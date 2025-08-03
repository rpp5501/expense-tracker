const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  month: {
    type: Date,
    required: [true, 'Month is required'],
    index: true
  },
  totalSpending: {
    type: Number,
    required: [true, 'Total spending is required'],
    min: [0, 'Total spending cannot be negative'],
    default: 0,
    set: function(value) {
      return Math.round(value * 100) / 100; // Round to 2 decimal places
    }
  },
  categoryBreakdown: {
    groceries: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    transport: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    dining: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    entertainment: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    utilities: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    healthcare: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    shopping: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    fuel: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    education: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    travel: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    business: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    personal: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    },
    other: {
      amount: { type: Number, default: 0, min: 0 },
      count: { type: Number, default: 0, min: 0 },
      percentage: { type: Number, default: 0, min: 0, max: 100 }
    }
  },
  spendingTrends: [{
    period: {
      type: String,
      enum: ['week', 'month', 'quarter'],
      required: true
    },
    trend: {
      type: String,
      enum: ['increasing', 'decreasing', 'stable'],
      required: true
    },
    percentage: {
      type: Number,
      required: true
    },
    category: {
      type: String,
      required: true
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.5
    }
  }],
  anomalies: [{
    date: {
      type: Date,
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    category: {
      type: String,
      required: true
    },
    merchantName: {
      type: String,
      required: true
    },
    deviationScore: {
      type: Number,
      required: true,
      min: 0
    },
    type: {
      type: String,
      enum: ['high_amount', 'unusual_category', 'frequent_merchant', 'time_anomaly'],
      required: true
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    description: {
      type: String,
      required: true
    }
  }],
  budgetComparison: {
    budgetAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    actualAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    variance: {
      type: Number,
      default: 0
    },
    variancePercentage: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['under_budget', 'on_budget', 'over_budget'],
      default: 'on_budget'
    }
  },
  insights: [{
    type: {
      type: String,
      enum: ['savings_opportunity', 'spending_pattern', 'budget_recommendation', 'category_insight'],
      required: true
    },
    message: {
      type: String,
      required: true,
      maxlength: [500, 'Insight message cannot exceed 500 characters']
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    actionable: {
      type: Boolean,
      default: false
    },
    category: {
      type: String,
      default: null
    },
    estimatedSavings: {
      type: Number,
      default: 0,
      min: 0
    }
  }],
  averageDailySpending: {
    type: Number,
    default: 0,
    min: 0
  },
  topMerchants: [{
    name: {
      type: String,
      required: true
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    transactionCount: {
      type: Number,
      required: true,
      min: 0
    },
    category: {
      type: String,
      required: true
    }
  }],
  lastCalculated: {
    type: Date,
    default: Date.now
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

// Compound unique index to prevent duplicate analytics for same user-month
analyticsSchema.index({ userId: 1, month: 1 }, { unique: true });

// Additional indexes for efficient queries
analyticsSchema.index({ userId: 1, createdAt: -1 });
analyticsSchema.index({ 'anomalies.severity': 1 });
analyticsSchema.index({ 'insights.priority': 1 });

// Pre-save middleware to calculate percentages and derived fields
analyticsSchema.pre('save', function(next) {
  // Calculate category percentages
  const total = this.totalSpending;
  if (total > 0) {
    Object.keys(this.categoryBreakdown).forEach(category => {
      if (this.categoryBreakdown[category] && this.categoryBreakdown[category].amount) {
        this.categoryBreakdown[category].percentage = 
          Math.round((this.categoryBreakdown[category].amount / total) * 100 * 100) / 100;
      }
    });
  }
  
  // Calculate budget variance
  if (this.budgetComparison.budgetAmount > 0) {
    this.budgetComparison.variance = this.budgetComparison.actualAmount - this.budgetComparison.budgetAmount;
    this.budgetComparison.variancePercentage = 
      Math.round((this.budgetComparison.variance / this.budgetComparison.budgetAmount) * 100 * 100) / 100;
    
    // Set budget status
    if (this.budgetComparison.variancePercentage < -5) {
      this.budgetComparison.status = 'under_budget';
    } else if (this.budgetComparison.variancePercentage > 10) {
      this.budgetComparison.status = 'over_budget';
    } else {
      this.budgetComparison.status = 'on_budget';
    }
  }
  
  // Update last calculated timestamp
  this.lastCalculated = new Date();
  
  next();
});

// Static method to find analytics by user and date range
analyticsSchema.statics.findByUserAndDateRange = function(userId, startDate, endDate) {
  return this.find({
    userId: userId,
    month: {
      $gte: startDate,
      $lte: endDate
    }
  }).sort({ month: -1 });
};

// Static method to get user's annual analytics
analyticsSchema.statics.getAnnualAnalytics = function(userId, year) {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year + 1, 0, 1);
  
  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        month: { $gte: startDate, $lt: endDate }
      }
    },
    {
      $group: {
        _id: null,
        totalSpending: { $sum: '$totalSpending' },
        averageMonthlySpending: { $avg: '$totalSpending' },
        months: { $push: '$$ROOT' }
      }
    }
  ]);
};

// Static method to get latest analytics for user
analyticsSchema.statics.getLatestForUser = function(userId) {
  return this.findOne({ userId: userId }).sort({ month: -1 });
};

// Instance method to add an insight
analyticsSchema.methods.addInsight = function(insight) {
  this.insights.push(insight);
  return this.save();
};

// Instance method to add an anomaly
analyticsSchema.methods.addAnomaly = function(anomaly) {
  this.anomalies.push(anomaly);
  return this.save();
};

// Instance method to get top spending categories
analyticsSchema.methods.getTopCategories = function(limit = 5) {
  return Object.entries(this.categoryBreakdown)
    .map(([category, data]) => ({
      category,
      amount: data.amount,
      percentage: data.percentage,
      count: data.count
    }))
    .filter(item => item.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
};

// Virtual for spending trend direction
analyticsSchema.virtual('overallTrend').get(function() {
  if (this.spendingTrends.length === 0) return 'stable';
  
  const increasingTrends = this.spendingTrends.filter(t => t.trend === 'increasing').length;
  const decreasingTrends = this.spendingTrends.filter(t => t.trend === 'decreasing').length;
  
  if (increasingTrends > decreasingTrends) return 'increasing';
  if (decreasingTrends > increasingTrends) return 'decreasing';
  return 'stable';
});

module.exports = mongoose.model('Analytics', analyticsSchema); 