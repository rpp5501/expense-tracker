/**
 * AI Analysis Engine for Spending Patterns and Trends
 * Main service for intelligent expense analytics with trend analysis, 
 * budget recommendations, and anomaly detection
 */

const Receipt = require('../models/Receipt');
const Analytics = require('../models/Analytics');
const LearningService = require('./learningService');

class AnalyticsService {
  constructor() {
    this.learningService = new LearningService();
    
    // Configuration for analysis algorithms
    this.config = {
      anomalyThreshold: 2.5, // Standard deviations for anomaly detection
      trendConfidenceThreshold: 0.7,
      budgetVarianceThreshold: 0.1, // 10% variance threshold
      minimumDataPoints: 3, // Minimum receipts needed for reliable analysis
      insightPriorityThresholds: {
        high: 0.8,
        medium: 0.5,
        low: 0.2
      }
    };
  }

  /**
   * Main method to generate comprehensive analytics for a user
   * @param {String} userId - User's MongoDB ObjectId
   * @param {Date} targetMonth - Month to analyze (default: current month)
   * @param {Object} options - Analysis options and preferences
   * @returns {Object} Complete analytics data
   */
  async generateMonthlyAnalytics(userId, targetMonth = new Date(), options = {}) {
    try {
      console.log(`🔄 Generating analytics for user ${userId}, month: ${targetMonth.toISOString().substring(0, 7)}`);
      
      // Get receipt data for analysis period
      const receipts = await this.getReceiptsForAnalysis(userId, targetMonth);
      
      if (receipts.length < this.config.minimumDataPoints) {
        console.log(`⚠️ Insufficient data: ${receipts.length} receipts (minimum: ${this.config.minimumDataPoints})`);
        return this.createMinimalAnalytics(userId, targetMonth, receipts);
      }

      // Generate all analytics components
      const analytics = await this.buildComprehensiveAnalytics(userId, targetMonth, receipts, options);
      
      // Save or update analytics in database
      const savedAnalytics = await this.saveAnalytics(userId, targetMonth, analytics);
      
      console.log(`✅ Analytics generated successfully for ${receipts.length} receipts`);
      return savedAnalytics;
      
    } catch (error) {
      console.error('❌ Error generating analytics:', error);
      throw new Error(`Analytics generation failed: ${error.message}`);
    }
  }

  /**
   * Get receipts for the specified analysis period
   */
  async getReceiptsForAnalysis(userId, targetMonth) {
    const startOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
    const endOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);
    
    return await Receipt.findByUserAndDateRange(userId, startOfMonth, endOfMonth);
  }

  /**
   * Build comprehensive analytics from receipt data
   */
  async buildComprehensiveAnalytics(userId, targetMonth, receipts, options) {
    // Calculate basic spending metrics
    const basicMetrics = this.calculateBasicMetrics(receipts);
    
    // Analyze spending trends
    const trendAnalysis = await this.analyzeSpendingTrends(userId, targetMonth, receipts);
    
    // Generate budget recommendations
    const budgetRecommendations = await this.generateBudgetRecommendations(userId, receipts);
    
    // Detect spending anomalies
    const anomalies = await this.detectSpendingAnomalies(userId, receipts);
    
    // Generate intelligent insights
    const insights = await this.generateIntelligentInsights(userId, receipts, {
      trends: trendAnalysis,
      budget: budgetRecommendations,
      anomalies: anomalies
    });

    return {
      userId,
      month: targetMonth,
      ...basicMetrics,
      spendingTrends: trendAnalysis,
      anomalies: anomalies,
      insights: insights,
      topMerchants: this.calculateTopMerchants(receipts),
      averageDailySpending: basicMetrics.totalSpending / new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate()
    };
  }

  /**
   * Calculate basic spending metrics and category breakdown
   */
  calculateBasicMetrics(receipts) {
    const categoryBreakdown = {};
    let totalSpending = 0;

    // Initialize all categories
    const categories = ['groceries', 'transport', 'dining', 'entertainment', 'utilities', 
                      'healthcare', 'shopping', 'fuel', 'education', 'travel', 'business', 'personal', 'other'];
    
    categories.forEach(category => {
      categoryBreakdown[category] = { amount: 0, count: 0, percentage: 0 };
    });

    // Process each receipt
    receipts.forEach(receipt => {
      const amount = receipt.amount || 0;
      const category = receipt.category || 'other';
      
      totalSpending += amount;
      
      if (categoryBreakdown[category]) {
        categoryBreakdown[category].amount += amount;
        categoryBreakdown[category].count += 1;
      }
    });

    // Calculate percentages
    Object.keys(categoryBreakdown).forEach(category => {
      if (totalSpending > 0) {
        categoryBreakdown[category].percentage = 
          Math.round((categoryBreakdown[category].amount / totalSpending) * 100 * 100) / 100;
      }
    });

    return {
      totalSpending: Math.round(totalSpending * 100) / 100,
      categoryBreakdown
    };
  }

  /**
   * Calculate top merchants by spending
   */
  calculateTopMerchants(receipts, limit = 5) {
    const merchantTotals = {};
    
    receipts.forEach(receipt => {
      const merchant = receipt.merchantName || 'Unknown';
      const amount = receipt.amount || 0;
      const category = receipt.category || 'other';
      
      if (!merchantTotals[merchant]) {
        merchantTotals[merchant] = {
          name: merchant,
          totalAmount: 0,
          transactionCount: 0,
          category: category
        };
      }
      
      merchantTotals[merchant].totalAmount += amount;
      merchantTotals[merchant].transactionCount += 1;
    });

    return Object.values(merchantTotals)
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, limit);
  }

  /**
   * Create minimal analytics for insufficient data scenarios
   */
  async createMinimalAnalytics(userId, targetMonth, receipts) {
    const basicMetrics = this.calculateBasicMetrics(receipts);
    
    return {
      userId,
      month: targetMonth,
      ...basicMetrics,
      spendingTrends: [],
      anomalies: [],
      insights: [{
        type: 'category_insight',
        message: receipts.length === 0 ? 
          '📊 No expenses recorded this month. Start by uploading your receipts!' :
          `📊 ${receipts.length} expenses recorded. Upload more receipts for better insights!`,
        priority: 'medium',
        actionable: true,
        estimatedSavings: 0
      }],
      topMerchants: this.calculateTopMerchants(receipts),
      averageDailySpending: basicMetrics.totalSpending / new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate()
    };
  }

  /**
   * Save or update analytics in the database
   */
  async saveAnalytics(userId, targetMonth, analyticsData) {
    try {
      const monthStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
      
      const savedAnalytics = await Analytics.findOneAndUpdate(
        { userId, month: monthStart },
        analyticsData,
        { 
          upsert: true, 
          new: true,
          runValidators: true
        }
      );
      
      return savedAnalytics;
    } catch (error) {
      console.error('Error saving analytics:', error);
      throw new Error(`Failed to save analytics: ${error.message}`);
    }
  }

  /**
   * Get analytics for a specific user and month
   */
  async getMonthlyAnalytics(userId, targetMonth = new Date()) {
    try {
      const monthStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
      
      let analytics = await Analytics.findOne({ userId, month: monthStart });
      
      // Generate analytics if not found or outdated
      if (!analytics || this.isAnalyticsOutdated(analytics)) {
        console.log('📊 Analytics not found or outdated, generating fresh data...');
        analytics = await this.generateMonthlyAnalytics(userId, targetMonth);
      }
      
      return analytics;
    } catch (error) {
      console.error('Error getting analytics:', error);
      throw new Error(`Failed to get analytics: ${error.message}`);
    }
  }

  /**
   * Check if analytics data is outdated and needs refresh
   */
  isAnalyticsOutdated(analytics, maxAgeHours = 24) {
    const now = new Date();
    const analyticsAge = now - analytics.lastCalculated;
    const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
    
    return analyticsAge > maxAgeMs;
  }

  /**
   * Get analytics comparison between two months
   */
  async getMonthlyComparison(userId, currentMonth, previousMonth) {
    try {
      const [current, previous] = await Promise.all([
        this.getMonthlyAnalytics(userId, currentMonth),
        this.getMonthlyAnalytics(userId, previousMonth)
      ]);

      return {
        current,
        previous,
        comparison: this.calculateMonthlyComparison(current, previous)
      };
    } catch (error) {
      console.error('Error getting monthly comparison:', error);
      throw new Error(`Failed to get monthly comparison: ${error.message}`);
    }
  }

  /**
   * Calculate comparison metrics between two months
   */
  calculateMonthlyComparison(current, previous) {
    if (!previous || !current) {
      return {
        totalSpendingChange: 0,
        totalSpendingChangePercentage: 0,
        categoryChanges: {},
        significantChanges: []
      };
    }

    const totalChange = current.totalSpending - previous.totalSpending;
    const totalChangePercentage = previous.totalSpending > 0 ? 
      (totalChange / previous.totalSpending) * 100 : 0;

    const categoryChanges = {};
    const significantChanges = [];

    Object.keys(current.categoryBreakdown).forEach(category => {
      const currentAmount = current.categoryBreakdown[category]?.amount || 0;
      const previousAmount = previous.categoryBreakdown[category]?.amount || 0;
      
      const change = currentAmount - previousAmount;
      const changePercentage = previousAmount > 0 ? (change / previousAmount) * 100 : 0;
      
      categoryChanges[category] = {
        change,
        changePercentage: Math.round(changePercentage * 100) / 100
      };

      // Identify significant changes (>20% change and >$50 difference)
      if (Math.abs(changePercentage) > 20 && Math.abs(change) > 50) {
        significantChanges.push({
          category,
          change,
          changePercentage: Math.round(changePercentage * 100) / 100,
          direction: change > 0 ? 'increase' : 'decrease'
        });
      }
    });

    return {
      totalSpendingChange: Math.round(totalChange * 100) / 100,
      totalSpendingChangePercentage: Math.round(totalChangePercentage * 100) / 100,
      categoryChanges,
      significantChanges
    };
  }

  // =================================================================
  // SUBTASK 7.2: Time-Series Spending Trends Analysis
  // =================================================================

  /**
   * Analyze spending trends across different time periods
   */
  async analyzeSpendingTrends(userId, targetMonth, currentReceipts) {
    try {
      console.log('🔄 Analyzing spending trends...');
      
      // Get historical data for trend analysis
      const historicalData = await this.getHistoricalSpendingData(userId, targetMonth, 6); // 6 months
      
      if (historicalData.length < 2) {
        console.log('⚠️ Insufficient historical data for trend analysis');
        return [];
      }

      const trends = [];
      
      // Monthly trend analysis
      const monthlyTrend = this.calculateMonthlyTrend(historicalData);
      if (monthlyTrend) trends.push(monthlyTrend);
      
      // Category-specific trend analysis
      const categoryTrends = this.calculateCategoryTrends(historicalData);
      trends.push(...categoryTrends);
      
      // Weekly trend analysis (current month only)
      const weeklyTrends = this.calculateWeeklyTrends(currentReceipts, targetMonth);
      trends.push(...weeklyTrends);

      console.log(`✅ Generated ${trends.length} spending trends`);
      return trends;
      
    } catch (error) {
      console.error('❌ Error analyzing spending trends:', error);
      return [];
    }
  }

  /**
   * Get historical spending data for trend analysis
   */
  async getHistoricalSpendingData(userId, targetMonth, monthsBack = 6) {
    const data = [];
    
    for (let i = monthsBack; i >= 0; i--) {
      const month = new Date(targetMonth.getFullYear(), targetMonth.getMonth() - i, 1);
      const startOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
      const endOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0);
      
      const receipts = await Receipt.findByUserAndDateRange(userId, startOfMonth, endOfMonth);
      const metrics = this.calculateBasicMetrics(receipts);
      
      data.push({
        month: month,
        receipts: receipts,
        ...metrics
      });
    }
    
    return data;
  }

  /**
   * Calculate overall monthly spending trend
   */
  calculateMonthlyTrend(historicalData) {
    if (historicalData.length < 3) return null;
    
    const amounts = historicalData.map(d => d.totalSpending);
    const trend = this.calculateTrendDirection(amounts);
    const confidence = this.calculateTrendConfidence(amounts);
    
    return {
      period: 'month',
      trend: trend.direction,
      percentage: Math.round(trend.percentage * 100) / 100,
      category: 'overall',
      confidence: confidence
    };
  }

  /**
   * Calculate trends for individual categories
   */
  calculateCategoryTrends(historicalData) {
    const trends = [];
    const categories = ['groceries', 'dining', 'transport', 'entertainment', 'shopping'];
    
    categories.forEach(category => {
      const amounts = historicalData.map(d => d.categoryBreakdown[category]?.amount || 0);
      
      // Only analyze if there's meaningful spending in this category
      if (amounts.some(amount => amount > 20)) {
        const trend = this.calculateTrendDirection(amounts);
        const confidence = this.calculateTrendConfidence(amounts);
        
        if (confidence > this.config.trendConfidenceThreshold) {
          trends.push({
            period: 'month',
            trend: trend.direction,
            percentage: Math.round(trend.percentage * 100) / 100,
            category: category,
            confidence: confidence
          });
        }
      }
    });
    
    return trends;
  }

  /**
   * Calculate weekly spending trends within current month
   */
  calculateWeeklyTrends(receipts, targetMonth) {
    const weeks = this.groupReceiptsByWeek(receipts, targetMonth);
    
    if (weeks.length < 3) return [];
    
    const weeklyAmounts = weeks.map(week => week.total);
    const trend = this.calculateTrendDirection(weeklyAmounts);
    
    return [{
      period: 'week',
      trend: trend.direction,
      percentage: Math.round(trend.percentage * 100) / 100,
      category: 'overall',
      confidence: this.calculateTrendConfidence(weeklyAmounts)
    }];
  }

  /**
   * Group receipts by week for weekly trend analysis
   */
  groupReceiptsByWeek(receipts, targetMonth) {
    const weeks = [];
    const startOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
    const endOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);
    
    let current = new Date(startOfMonth);
    
    while (current <= endOfMonth) {
      const weekStart = new Date(current);
      const weekEnd = new Date(current);
      weekEnd.setDate(weekEnd.getDate() + 6);
      
      if (weekEnd > endOfMonth) weekEnd.setTime(endOfMonth.getTime());
      
      const weekReceipts = receipts.filter(receipt => 
        receipt.date >= weekStart && receipt.date <= weekEnd
      );
      
      const weekTotal = weekReceipts.reduce((sum, receipt) => sum + (receipt.amount || 0), 0);
      
      weeks.push({
        start: weekStart,
        end: weekEnd,
        receipts: weekReceipts,
        total: weekTotal
      });
      
      current.setDate(current.getDate() + 7);
    }
    
    return weeks;
  }

  /**
   * Calculate trend direction and percentage change
   */
  calculateTrendDirection(amounts) {
    if (amounts.length < 2) return { direction: 'stable', percentage: 0 };
    
    const first = amounts[0];
    const last = amounts[amounts.length - 1];
    
    if (first === 0 && last === 0) return { direction: 'stable', percentage: 0 };
    if (first === 0) return { direction: 'increasing', percentage: 100 };
    
    const percentage = ((last - first) / first) * 100;
    
    let direction = 'stable';
    if (percentage > 5) direction = 'increasing';
    else if (percentage < -5) direction = 'decreasing';
    
    return { direction, percentage };
  }

  /**
   * Calculate confidence score for trend analysis
   */
  calculateTrendConfidence(amounts) {
    if (amounts.length < 3) return 0.3;
    
    // Calculate variance and consistency
    const mean = amounts.reduce((sum, val) => sum + val, 0) / amounts.length;
    const variance = amounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / amounts.length;
    const stdDev = Math.sqrt(variance);
    
    // Lower variance = higher confidence
    const normalizedVariance = mean > 0 ? stdDev / mean : 1;
    const confidence = Math.max(0.2, 1 - normalizedVariance);
    
    return Math.min(0.95, confidence);
  }

  // =================================================================
  // SUBTASK 7.3: Rule-Based Budget Recommendation Engine
  // =================================================================

  /**
   * Generate intelligent budget recommendations based on spending patterns
   */
  async generateBudgetRecommendations(userId, receipts) {
    try {
      console.log('🔄 Generating budget recommendations...');
      
      // Get historical spending for better recommendations
      const historicalData = await this.getHistoricalSpendingData(userId, new Date(), 3);
      
      const recommendations = [];
      
      // Category-based recommendations
      const categoryRecommendations = this.generateCategoryBudgetRecommendations(receipts, historicalData);
      recommendations.push(...categoryRecommendations);
      
      // Overall spending recommendations
      const overallRecommendation = this.generateOverallBudgetRecommendation(receipts, historicalData);
      if (overallRecommendation) recommendations.push(overallRecommendation);
      
      console.log(`✅ Generated ${recommendations.length} budget recommendations`);
      return recommendations;
      
    } catch (error) {
      console.error('❌ Error generating budget recommendations:', error);
      return [];
    }
  }

  /**
   * Generate budget recommendations for specific categories
   */
  generateCategoryBudgetRecommendations(receipts, historicalData) {
    const recommendations = [];
    const currentSpending = this.calculateBasicMetrics(receipts);
    
    // Define category-specific thresholds and advice
    const categoryRules = {
      dining: {
        threshold: 300,
        advice: "Consider cooking at home more often to reduce dining expenses",
        savingsRate: 0.25
      },
      entertainment: {
        threshold: 200,
        advice: "Look for free activities or streaming alternatives",
        savingsRate: 0.20
      },
      shopping: {
        threshold: 250,
        advice: "Create a shopping list and stick to it to avoid impulse purchases",
        savingsRate: 0.15
      },
      transport: {
        threshold: 150,
        advice: "Consider using public transport or carpooling options",
        savingsRate: 0.30
      },
      groceries: {
        threshold: 400,
        advice: "Plan meals ahead and use coupons to save on groceries",
        savingsRate: 0.10
      }
    };

    Object.keys(categoryRules).forEach(category => {
      const currentAmount = currentSpending.categoryBreakdown[category]?.amount || 0;
      const rule = categoryRules[category];
      
      if (currentAmount > rule.threshold) {
        const suggestedAmount = currentAmount * (1 - rule.savingsRate);
        const potentialSavings = currentAmount - suggestedAmount;
        
        recommendations.push({
          type: 'budget_recommendation',
          message: `💰 ${category.charAt(0).toUpperCase() + category.slice(1)}: You spent $${Math.round(currentAmount)} this month. ${rule.advice}`,
          priority: this.calculateRecommendationPriority(potentialSavings, currentAmount),
          actionable: true,
          category: category,
          estimatedSavings: Math.round(potentialSavings * 100) / 100,
          currentSpending: Math.round(currentAmount * 100) / 100,
          recommendedBudget: Math.round(suggestedAmount * 100) / 100
        });
      }
    });

    return recommendations;
  }

  /**
   * Generate overall budget recommendation
   */
  generateOverallBudgetRecommendation(receipts, historicalData) {
    if (historicalData.length < 2) return null;
    
    const currentTotal = this.calculateBasicMetrics(receipts).totalSpending;
    const averageHistorical = historicalData.reduce((sum, month) => sum + month.totalSpending, 0) / historicalData.length;
    
    const difference = currentTotal - averageHistorical;
    const percentageChange = averageHistorical > 0 ? (difference / averageHistorical) * 100 : 0;
    
    if (Math.abs(percentageChange) > 15) {
      const direction = difference > 0 ? 'increased' : 'decreased';
      const suggestion = difference > 0 ? 
        'Consider reviewing your expenses and identifying areas to cut back' :
        'Great job on reducing your spending this month!';
      
      return {
        type: 'budget_recommendation',
        message: `📊 Your total spending has ${direction} by ${Math.abs(Math.round(percentageChange))}% compared to your average. ${suggestion}`,
        priority: difference > 0 ? 'high' : 'low',
        actionable: difference > 0,
        category: 'overall',
        estimatedSavings: difference > 0 ? Math.round(difference * 0.1 * 100) / 100 : 0,
        currentSpending: Math.round(currentTotal * 100) / 100,
        historicalAverage: Math.round(averageHistorical * 100) / 100
      };
    }
    
    return null;
  }

  /**
   * Calculate priority level for recommendations
   */
  calculateRecommendationPriority(potentialSavings, currentAmount) {
    const savingsPercentage = currentAmount > 0 ? (potentialSavings / currentAmount) : 0;
    
    if (savingsPercentage > 0.3 || potentialSavings > 100) return 'high';
    if (savingsPercentage > 0.15 || potentialSavings > 50) return 'medium';
    return 'low';
  }

  // =================================================================
  // SUBTASK 7.4: Statistical Anomaly Detection System
  // =================================================================

  /**
   * Detect spending anomalies using statistical analysis
   */
  async detectSpendingAnomalies(userId, receipts) {
    try {
      console.log('🔄 Detecting spending anomalies...');
      
      if (receipts.length < this.config.minimumDataPoints) {
        console.log('⚠️ Insufficient data for anomaly detection');
        return [];
      }

      const anomalies = [];
      
      // High amount anomalies
      const amountAnomalies = this.detectAmountAnomalies(receipts);
      anomalies.push(...amountAnomalies);
      
      // Unusual category anomalies
      const categoryAnomalies = this.detectCategoryAnomalies(receipts);
      anomalies.push(...categoryAnomalies);
      
      // Frequent merchant anomalies
      const merchantAnomalies = this.detectMerchantAnomalies(receipts);
      anomalies.push(...merchantAnomalies);
      
      // Time-based anomalies
      const timeAnomalies = this.detectTimeAnomalies(receipts);
      anomalies.push(...timeAnomalies);

      console.log(`✅ Detected ${anomalies.length} spending anomalies`);
      return anomalies;
      
    } catch (error) {
      console.error('❌ Error detecting anomalies:', error);
      return [];
    }
  }

  /**
   * Detect unusually high spending amounts
   */
  detectAmountAnomalies(receipts) {
    const amounts = receipts.map(r => r.amount || 0);
    const stats = this.calculateStatistics(amounts);
    const threshold = stats.mean + (this.config.anomalyThreshold * stats.stdDev);
    
    const anomalies = [];
    
    receipts.forEach(receipt => {
      if (receipt.amount > threshold && receipt.amount > 100) { // Only flag if >$100
        const deviationScore = (receipt.amount - stats.mean) / stats.stdDev;
        
        anomalies.push({
          date: receipt.date,
          amount: receipt.amount,
          category: receipt.category,
          merchantName: receipt.merchantName,
          deviationScore: Math.round(deviationScore * 100) / 100,
          type: 'high_amount',
          severity: this.calculateAnomalySeverity(deviationScore),
          description: `Unusually high expense of $${receipt.amount} at ${receipt.merchantName}`
        });
      }
    });
    
    return anomalies;
  }

  /**
   * Detect unusual spending patterns by category
   */
  detectCategoryAnomalies(receipts) {
    const anomalies = [];
    const categoryStats = {};
    
    // Calculate statistics for each category
    const categories = [...new Set(receipts.map(r => r.category))];
    
    categories.forEach(category => {
      const categoryReceipts = receipts.filter(r => r.category === category);
      const amounts = categoryReceipts.map(r => r.amount || 0);
      
      if (amounts.length >= 3) {
        categoryStats[category] = this.calculateStatistics(amounts);
      }
    });
    
    // Check for anomalies within each category
    receipts.forEach(receipt => {
      const category = receipt.category;
      if (categoryStats[category]) {
        const stats = categoryStats[category];
        const threshold = stats.mean + (this.config.anomalyThreshold * stats.stdDev);
        
        if (receipt.amount > threshold) {
          const deviationScore = (receipt.amount - stats.mean) / stats.stdDev;
          
          anomalies.push({
            date: receipt.date,
            amount: receipt.amount,
            category: receipt.category,
            merchantName: receipt.merchantName,
            deviationScore: Math.round(deviationScore * 100) / 100,
            type: 'unusual_category',
            severity: this.calculateAnomalySeverity(deviationScore),
            description: `Unusual ${category} expense of $${receipt.amount} at ${receipt.merchantName}`
          });
        }
      }
    });
    
    return anomalies;
  }

  /**
   * Detect unusually frequent spending at specific merchants
   */
  detectMerchantAnomalies(receipts) {
    const merchantCounts = {};
    const merchantTotals = {};
    
    receipts.forEach(receipt => {
      const merchant = receipt.merchantName;
      merchantCounts[merchant] = (merchantCounts[merchant] || 0) + 1;
      merchantTotals[merchant] = (merchantTotals[merchant] || 0) + (receipt.amount || 0);
    });
    
    const anomalies = [];
    
    Object.keys(merchantCounts).forEach(merchant => {
      const count = merchantCounts[merchant];
      const total = merchantTotals[merchant];
      
      // Flag if >5 transactions at same merchant in a month
      if (count > 5) {
        anomalies.push({
          date: new Date(), // Use current date for merchant anomalies
          amount: total,
          category: 'various',
          merchantName: merchant,
          deviationScore: count / 5, // Relative to threshold
          type: 'frequent_merchant',
          severity: count > 10 ? 'high' : 'medium',
          description: `Frequent spending at ${merchant}: ${count} transactions totaling $${Math.round(total)}`
        });
      }
    });
    
    return anomalies;
  }

  /**
   * Detect unusual spending times or patterns
   */
  detectTimeAnomalies(receipts) {
    const anomalies = [];
    
    // Group by day of week
    const dayStats = {};
    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    
    receipts.forEach(receipt => {
      const dayOfWeek = receipt.date.getDay();
      const dayName = daysOfWeek[dayOfWeek];
      
      if (!dayStats[dayName]) {
        dayStats[dayName] = { amounts: [], count: 0 };
      }
      
      dayStats[dayName].amounts.push(receipt.amount || 0);
      dayStats[dayName].count += 1;
    });
    
    // Check for unusual spending days
    Object.keys(dayStats).forEach(day => {
      const stats = dayStats[day];
      if (stats.count > 1) {
        const total = stats.amounts.reduce((sum, amount) => sum + amount, 0);
        const average = total / stats.count;
        
        // Flag if spending >3x average for that day
        stats.amounts.forEach((amount, index) => {
          if (amount > average * 3 && amount > 50) {
            // Find the actual receipt for this amount
            const receipt = receipts.find(r => 
              daysOfWeek[r.date.getDay()] === day && r.amount === amount
            );
            
            if (receipt) {
              anomalies.push({
                date: receipt.date,
                amount: receipt.amount,
                category: receipt.category,
                merchantName: receipt.merchantName,
                deviationScore: amount / average,
                type: 'time_anomaly',
                severity: 'medium',
                description: `Unusual ${day} spending of $${amount} at ${receipt.merchantName}`
              });
            }
          }
        });
      }
    });
    
    return anomalies;
  }

  /**
   * Calculate basic statistics for a dataset
   */
  calculateStatistics(data) {
    if (data.length === 0) return { mean: 0, stdDev: 0, min: 0, max: 0 };
    
    const mean = data.reduce((sum, val) => sum + val, 0) / data.length;
    const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
    const stdDev = Math.sqrt(variance);
    
    return {
      mean,
      stdDev,
      min: Math.min(...data),
      max: Math.max(...data)
    };
  }

  /**
   * Calculate severity level for anomalies
   */
  calculateAnomalySeverity(deviationScore) {
    if (deviationScore > 4) return 'high';
    if (deviationScore > 2.5) return 'medium';
    return 'low';
  }

  // =================================================================
  // SUBTASK 7.5: User-Friendly Insight Message Generator
  // =================================================================

  /**
   * Generate intelligent, actionable insights from analytics data
   */
  async generateIntelligentInsights(userId, receipts, analysisData) {
    try {
      console.log('🔄 Generating intelligent insights...');
      
      const insights = [];
      
      // Spending pattern insights
      const patternInsights = this.generateSpendingPatternInsights(receipts, analysisData.trends);
      insights.push(...patternInsights);
      
      // Savings opportunity insights
      const savingsInsights = this.generateSavingsOpportunityInsights(receipts, analysisData.budget);
      insights.push(...savingsInsights);
      
      // Trend-based insights
      const trendInsights = this.generateTrendBasedInsights(analysisData.trends);
      insights.push(...trendInsights);
      
      // Anomaly insights
      const anomalyInsights = this.generateAnomalyInsights(analysisData.anomalies);
      insights.push(...anomalyInsights);
      
      // General category insights
      const categoryInsights = this.generateCategoryInsights(receipts);
      insights.push(...categoryInsights);

      console.log(`✅ Generated ${insights.length} intelligent insights`);
      return insights.slice(0, 8); // Limit to 8 most important insights
      
    } catch (error) {
      console.error('❌ Error generating insights:', error);
      return [];
    }
  }

  /**
   * Generate insights about spending patterns
   */
  generateSpendingPatternInsights(receipts, trends) {
    const insights = [];
    const metrics = this.calculateBasicMetrics(receipts);
    const topCategories = Object.entries(metrics.categoryBreakdown)
      .filter(([_, data]) => data.amount > 0)
      .sort(([_, a], [__, b]) => b.amount - a.amount)
      .slice(0, 3);

    if (topCategories.length > 0) {
      const topCategory = topCategories[0];
      const percentage = topCategory[1].percentage;
      
      if (percentage > 40) {
        insights.push({
          type: 'spending_pattern',
          message: `🎯 ${Math.round(percentage)}% of your spending goes to ${topCategory[0]}. Consider if this aligns with your priorities.`,
          priority: 'medium',
          actionable: true,
          category: topCategory[0],
          estimatedSavings: 0
        });
      }
      
      // Balanced spending insight
      if (topCategories.length >= 3 && topCategories[0][1].percentage < 35) {
        insights.push({
          type: 'spending_pattern',
          message: `⚖️ Your spending is well-balanced across ${topCategory[0]} (${Math.round(topCategories[0][1].percentage)}%), ${topCategories[1][0]} (${Math.round(topCategories[1][1].percentage)}%), and ${topCategories[2][0]} (${Math.round(topCategories[2][1].percentage)}%).`,
          priority: 'low',
          actionable: false,
          category: null,
          estimatedSavings: 0
        });
      }
    }

    return insights;
  }

  /**
   * Generate savings opportunity insights
   */
  generateSavingsOpportunityInsights(receipts, budgetRecommendations) {
    const insights = [];
    
    if (budgetRecommendations && budgetRecommendations.length > 0) {
      const totalSavings = budgetRecommendations.reduce((sum, rec) => sum + (rec.estimatedSavings || 0), 0);
      
      if (totalSavings > 50) {
        insights.push({
          type: 'savings_opportunity',
          message: `💰 I found potential savings of $${Math.round(totalSavings)} this month across ${budgetRecommendations.length} categories.`,
          priority: 'high',
          actionable: true,
          category: null,
          estimatedSavings: Math.round(totalSavings * 100) / 100
        });
      }
    }

    // Quick wins insight
    const diningAmount = receipts.filter(r => r.category === 'dining').reduce((sum, r) => sum + (r.amount || 0), 0);
    if (diningAmount > 150) {
      insights.push({
        type: 'savings_opportunity',
        message: `🍽️ You spent $${Math.round(diningAmount)} on dining. Cooking at home just 2 more times could save $40-60 monthly.`,
        priority: 'medium',
        actionable: true,
        category: 'dining',
        estimatedSavings: 50
      });
    }

    return insights;
  }

  /**
   * Generate insights based on spending trends
   */
  generateTrendBasedInsights(trends) {
    const insights = [];
    
    if (!trends || trends.length === 0) return insights;
    
    // Overall spending trends
    const overallTrend = trends.find(t => t.category === 'overall');
    if (overallTrend) {
      if (overallTrend.trend === 'increasing' && overallTrend.percentage > 15) {
        insights.push({
          type: 'spending_pattern',
          message: `📈 Your spending increased by ${Math.round(overallTrend.percentage)}%. Time to review your budget and identify areas to optimize.`,
          priority: 'high',
          actionable: true,
          category: 'overall',
          estimatedSavings: 0
        });
      } else if (overallTrend.trend === 'decreasing' && overallTrend.percentage < -10) {
        insights.push({
          type: 'spending_pattern',
          message: `📉 Great job! You reduced spending by ${Math.abs(Math.round(overallTrend.percentage))}% compared to previous periods.`,
          priority: 'low',
          actionable: false,
          category: 'overall',
          estimatedSavings: 0
        });
      }
    }
    
    // Category-specific trend insights
    const significantTrends = trends.filter(t => 
      t.category !== 'overall' && 
      Math.abs(t.percentage) > 25 && 
      t.confidence > 0.7
    );
    
    significantTrends.forEach(trend => {
      const direction = trend.trend === 'increasing' ? 'increased' : 'decreased';
      const emoji = trend.trend === 'increasing' ? '⚠️' : '✅';
      
      insights.push({
        type: 'spending_pattern',
        message: `${emoji} Your ${trend.category} spending ${direction} by ${Math.abs(Math.round(trend.percentage))}% recently.`,
        priority: trend.trend === 'increasing' ? 'medium' : 'low',
        actionable: trend.trend === 'increasing',
        category: trend.category,
        estimatedSavings: 0
      });
    });

    return insights;
  }

  /**
   * Generate insights from detected anomalies
   */
  generateAnomalyInsights(anomalies) {
    const insights = [];
    
    if (!anomalies || anomalies.length === 0) return insights;
    
    // High severity anomalies
    const highSeverityAnomalies = anomalies.filter(a => a.severity === 'high');
    if (highSeverityAnomalies.length > 0) {
      insights.push({
        type: 'spending_pattern',
        message: `🔍 I detected ${highSeverityAnomalies.length} unusual high-value expenses this month. Review these to ensure they're legitimate.`,
        priority: 'high',
        actionable: true,
        category: null,
        estimatedSavings: 0
      });
    }
    
    // Frequent merchant anomalies
    const frequentMerchantAnomalies = anomalies.filter(a => a.type === 'frequent_merchant');
    if (frequentMerchantAnomalies.length > 0) {
      const merchant = frequentMerchantAnomalies[0].merchantName;
      insights.push({
        type: 'spending_pattern',
        message: `🏪 You've been shopping frequently at ${merchant}. Consider if these purchases are necessary or habitual.`,
        priority: 'medium',
        actionable: true,
        category: null,
        estimatedSavings: 0
      });
    }

    return insights;
  }

  /**
   * Generate general category-based insights
   */
  generateCategoryInsights(receipts) {
    const insights = [];
    const metrics = this.calculateBasicMetrics(receipts);
    
    // Zero spending insights
    const zeroCategories = Object.entries(metrics.categoryBreakdown)
      .filter(([_, data]) => data.amount === 0)
      .map(([category, _]) => category);
    
    if (zeroCategories.includes('healthcare') && receipts.length > 5) {
      insights.push({
        type: 'category_insight',
        message: `🏥 No healthcare expenses recorded this month. Don't forget to track medical expenses for better budgeting.`,
        priority: 'low',
        actionable: true,
        category: 'healthcare',
        estimatedSavings: 0
      });
    }
    
    // Entertainment vs necessities balance
    const entertainment = metrics.categoryBreakdown.entertainment?.amount || 0;
    const necessities = (metrics.categoryBreakdown.groceries?.amount || 0) + 
                       (metrics.categoryBreakdown.utilities?.amount || 0);
    
    if (entertainment > necessities && entertainment > 100) {
      insights.push({
        type: 'category_insight',
        message: `🎭 Entertainment expenses ($${Math.round(entertainment)}) exceed basic necessities. Consider rebalancing your budget.`,
        priority: 'medium',
        actionable: true,
        category: 'entertainment',
        estimatedSavings: Math.round(entertainment * 0.2)
      });
    }

    return insights;
  }
}

module.exports = AnalyticsService;