/**
 * Learned Pattern Model
 * Stores machine learning patterns from user corrections for expense categorization
 */

const mongoose = require('mongoose');

const learnedPatternSchema = new mongoose.Schema({
  // Pattern identification
  patternType: {
    type: String,
    enum: ['merchant', 'item', 'amount_range', 'context', 'composite'],
    required: true,
    index: true
  },
  
  // Pattern key for quick lookup
  patternKey: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  
  // Normalized pattern value
  normalizedValue: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  
  // Category this pattern maps to
  category: {
    type: String,
    required: true,
    enum: [
      'groceries', 'transport', 'dining', 'entertainment', 'utilities',
      'healthcare', 'shopping', 'fuel', 'education', 'travel',
      'business', 'personal', 'other'
    ]
  },
  
  // Confidence metrics
  confidence: {
    type: Number,
    required: true,
    min: 0,
    max: 1,
    default: 0.5
  },
  
  // Learning statistics
  statistics: {
    totalCorrections: {
      type: Number,
      default: 1,
      min: 0
    },
    successfulPredictions: {
      type: Number,
      default: 0,
      min: 0
    },
    incorrectPredictions: {
      type: Number,
      default: 0,
      min: 0
    },
    lastAccuracy: {
      type: Number,
      min: 0,
      max: 1,
      default: 0
    }
  },
  
  // User learning data
  userLearning: {
    // Number of unique users who made this correction
    uniqueUsers: {
      type: Number,
      default: 1,
      min: 0
    },
    
    // Most recent user who made this correction
    lastCorrectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    
    // First user who established this pattern
    establishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  
  // Pattern context data
  contextData: {
    // Amount ranges where this pattern applies
    amountRange: {
      min: {
        type: Number,
        min: 0
      },
      max: {
        type: Number,
        min: 0
      }
    },
    
    // Time patterns (e.g., this merchant is usually groceries on weekends)
    timePatterns: {
      daysOfWeek: [{
        type: Number,
        min: 0,
        max: 6
      }],
      hoursOfDay: [{
        type: Number,
        min: 0,
        max: 23
      }]
    },
    
    // Associated item patterns
    commonItems: [String],
    
    // Geographic patterns (if available)
    locations: [String]
  },
  
  // Pattern validation
  validation: {
    isValidated: {
      type: Boolean,
      default: false
    },
    validatedAt: Date,
    validatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    validationMethod: {
      type: String,
      enum: ['manual', 'automated', 'crowdsourced']
    }
  },
  
  // System metadata
  metadata: {
    learningSource: {
      type: String,
      enum: ['user_correction', 'batch_learning', 'automated_discovery'],
      default: 'user_correction'
    },
    
    // Algorithm version that created this pattern
    algorithmVersion: {
      type: String,
      default: '1.0.0'
    },
    
    // Weight of this pattern in decision making
    weight: {
      type: Number,
      min: 0,
      max: 1,
      default: 1.0
    },
    
    // Pattern expiry (for patterns that might become outdated)
    expiresAt: Date,
    
    // Notes about this pattern
    notes: String
  }
  
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes for efficient queries
learnedPatternSchema.index({ patternType: 1, patternKey: 1 }, { unique: true });
learnedPatternSchema.index({ category: 1, confidence: -1 });
learnedPatternSchema.index({ 'userLearning.lastCorrectedBy': 1, createdAt: -1 });
learnedPatternSchema.index({ confidence: -1, 'statistics.totalCorrections': -1 });

// Text index for pattern search
learnedPatternSchema.index({ 
  normalizedValue: 'text', 
  'contextData.commonItems': 'text',
  'metadata.notes': 'text'
});

// Virtual for accuracy calculation
learnedPatternSchema.virtual('accuracy').get(function() {
  const total = this.statistics.successfulPredictions + this.statistics.incorrectPredictions;
  return total > 0 ? this.statistics.successfulPredictions / total : 0;
});

// Virtual for pattern strength (combination of confidence and corrections)
learnedPatternSchema.virtual('strength').get(function() {
  const correctionWeight = Math.min(this.statistics.totalCorrections / 10, 1); // Cap at 10 corrections
  return this.confidence * 0.7 + correctionWeight * 0.3;
});

// Pre-save middleware for data validation and updates
learnedPatternSchema.pre('save', function(next) {
  // Update confidence based on accuracy
  if (this.statistics.successfulPredictions + this.statistics.incorrectPredictions >= 5) {
    const accuracy = this.accuracy;
    
    // Adjust confidence based on accuracy
    if (accuracy >= 0.8) {
      this.confidence = Math.min(this.confidence + 0.1, 1.0);
    } else if (accuracy < 0.6) {
      this.confidence = Math.max(this.confidence - 0.1, 0.2);
    }
    
    this.statistics.lastAccuracy = accuracy;
  }
  
  // Set expiry for low-confidence patterns
  if (this.confidence < 0.3 && this.statistics.totalCorrections < 3) {
    this.metadata.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  }
  
  next();
});

// Static method to find patterns for a given context
learnedPatternSchema.statics.findPatternsForContext = function(context) {
  const query = {
    $or: [],
    'metadata.expiresAt': { $gt: new Date() }
  };
  
  // Add merchant pattern
  if (context.merchantName) {
    const normalizedMerchant = context.merchantName.toLowerCase()
      .replace(/[^a-z0-9]/g, '').substring(0, 20);
    
    query.$or.push({
      patternType: 'merchant',
      normalizedValue: { $regex: normalizedMerchant, $options: 'i' }
    });
  }
  
  // Add item patterns
  if (context.items && context.items.length > 0) {
    const itemNames = context.items.map(item => 
      item.name?.toLowerCase().replace(/[^a-z0-9]/g, '')
    ).filter(Boolean);
    
    if (itemNames.length > 0) {
      query.$or.push({
        patternType: 'item',
        normalizedValue: { $in: itemNames }
      });
    }
  }
  
  // Add amount range patterns
  if (context.amount) {
    query.$or.push({
      patternType: 'amount_range',
      'contextData.amountRange.min': { $lte: context.amount },
      'contextData.amountRange.max': { $gte: context.amount }
    });
  }
  
  return this.find(query)
    .sort({ confidence: -1, 'statistics.totalCorrections': -1 })
    .limit(10);
};

// Static method to create or update a pattern
learnedPatternSchema.statics.createOrUpdatePattern = function(patternData) {
  const { patternType, patternKey, normalizedValue, category, userId, contextData } = patternData;
  
  return this.findOneAndUpdate(
    { patternType, patternKey },
    {
      $set: {
        normalizedValue,
        category,
        'userLearning.lastCorrectedBy': userId,
        contextData: contextData || {}
      },
      $inc: {
        'statistics.totalCorrections': 1
      },
      $setOnInsert: {
        confidence: 0.7,
        'userLearning.establishedBy': userId,
        'userLearning.uniqueUsers': 1,
        'metadata.learningSource': 'user_correction',
        'metadata.algorithmVersion': '1.0.0'
      }
    },
    {
      new: true,
      upsert: true,
      runValidators: true
    }
  );
};

// Instance method to record prediction result
learnedPatternSchema.methods.recordPrediction = function(wasCorrect) {
  if (wasCorrect) {
    this.statistics.successfulPredictions++;
  } else {
    this.statistics.incorrectPredictions++;
  }
  
  return this.save();
};

// Instance method to check if pattern should be deprecated
learnedPatternSchema.methods.shouldDeprecate = function() {
  return this.confidence < 0.2 || 
         (this.accuracy < 0.3 && this.statistics.totalCorrections >= 10) ||
         (this.metadata.expiresAt && this.metadata.expiresAt < new Date());
};

module.exports = mongoose.model('LearnedPattern', learnedPatternSchema);