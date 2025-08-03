const mongoose = require('mongoose');

const receiptSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  imageUrl: {
    type: String,
    required: [true, 'Image URL is required'],
    trim: true
  },
  extractedData: {
    rawText: {
      type: String,
      default: ''
    },
    merchantName: {
      type: String,
      trim: true,
      default: ''
    },
    items: [{
      name: {
        type: String,
        trim: true
      },
      price: {
        type: Number,
        min: 0
      },
      quantity: {
        type: Number,
        min: 1,
        default: 1
      }
    }],
    subtotal: {
      type: Number,
      min: 0,
      default: 0
    },
    tax: {
      type: Number,
      min: 0,
      default: 0
    },
    tip: {
      type: Number,
      min: 0,
      default: 0
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0
    }
  },
  category: {
    type: String,
    enum: [
      'groceries',
      'transport',
      'dining',
      'entertainment',
      'utilities',
      'healthcare',
      'shopping',
      'fuel',
      'education',
      'travel',
      'business',
      'personal',
      'other'
    ],
    default: 'other'
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative'],
    set: function(value) {
      return Math.round(value * 100) / 100; // Round to 2 decimal places
    }
  },
  merchantName: {
    type: String,
    required: [true, 'Merchant name is required'],
    trim: true,
    maxlength: [100, 'Merchant name cannot exceed 100 characters']
  },
  date: {
    type: Date,
    required: [true, 'Receipt date is required'],
    index: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'processed', 'failed', 'manual_review'],
    default: 'pending',
    index: true
  },
  processingError: {
    type: String,
    default: null
  },
  manuallyEdited: {
    type: Boolean,
    default: false
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters'],
    default: ''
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
receiptSchema.index({ userId: 1, date: -1 });
receiptSchema.index({ userId: 1, category: 1 });
receiptSchema.index({ userId: 1, status: 1 });
receiptSchema.index({ userId: 1, createdAt: -1 });
receiptSchema.index({ merchantName: 'text', 'extractedData.items.name': 'text' });

// Virtual for total amount including tax and tip
receiptSchema.virtual('totalAmount').get(function() {
  return Math.round((this.amount + (this.extractedData.tax || 0) + (this.extractedData.tip || 0)) * 100) / 100;
});

// Pre-save middleware to ensure data consistency
receiptSchema.pre('save', function(next) {
  // Auto-populate merchantName from extractedData if not provided
  if (!this.merchantName && this.extractedData.merchantName) {
    this.merchantName = this.extractedData.merchantName;
  }
  
  // Ensure amount matches extractedData subtotal if available
  if (this.extractedData.subtotal && this.extractedData.subtotal > 0 && !this.manuallyEdited) {
    this.amount = this.extractedData.subtotal;
  }
  
  next();
});

// Static method to find receipts by user and date range
receiptSchema.statics.findByUserAndDateRange = function(userId, startDate, endDate) {
  return this.find({
    userId: userId,
    date: {
      $gte: startDate,
      $lte: endDate
    }
  }).sort({ date: -1 });
};

// Static method to get spending by category for a user
receiptSchema.statics.getSpendingByCategory = function(userId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        date: { $gte: startDate, $lte: endDate },
        status: 'processed'
      }
    },
    {
      $group: {
        _id: '$category',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    },
    {
      $sort: { totalAmount: -1 }
    }
  ]);
};

// Static method to get monthly spending totals
receiptSchema.statics.getMonthlySpending = function(userId, year) {
  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        date: {
          $gte: new Date(year, 0, 1),
          $lt: new Date(year + 1, 0, 1)
        },
        status: 'processed'
      }
    },
    {
      $group: {
        _id: { $month: '$date' },
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    },
    {
      $sort: { '_id': 1 }
    }
  ]);
};

// Instance method to mark as manually edited
receiptSchema.methods.markAsManuallyEdited = function() {
  this.manuallyEdited = true;
  this.status = 'processed';
  return this.save();
};

module.exports = mongoose.model('Receipt', receiptSchema); 