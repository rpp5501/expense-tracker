const express = require('express');
const router = express.Router();
const AuthMiddleware = require('../middleware/auth');
const rateLimitMiddleware = require('../middleware/rateLimit');
const AnalyticsService = require('../services/analyticsService');
const cacheManager = require('../utils/cacheUtils');
const { paginationMiddleware, createPaginatedResponse, paginateArray } = require('../utils/paginationUtils');

/**
 * Analytics Routes
 * All routes are prefixed with /api/analytics
 * All routes require authentication
 */

const analyticsService = new AnalyticsService();

/**
 * Caching middleware for analytics endpoints
 */
const cacheMiddleware = (cacheType, ttl = 15 * 60 * 1000) => {
  return async (req, res, next) => {
    // Skip cache if disabled
    if (!cacheManager.isEnabled()) {
      return next();
    }

    const userId = req.user.id;
    const cacheKey = cacheManager.generateKey(userId, cacheType, {
      month: req.query.month || req.body.month,
      period: req.query.period,
      currentMonth: req.query.currentMonth,
      previousMonth: req.query.previousMonth
    });

    // Try to get from cache
    const cachedData = cacheManager.get(cacheKey);
    if (cachedData) {
      return res.json({
        ...cachedData,
        meta: {
          ...cachedData.meta,
          cached: true,
          cacheKey: cacheKey.split(':').pop()
        }
      });
    }

    // Store original res.json function
    const originalJson = res.json;
    
    // Override res.json to cache the response
    res.json = function(data) {
      if (data.success && data.data) {
        cacheManager.set(cacheKey, data, ttl);
      }
      originalJson.call(this, data);
    };

    next();
  };
};

/**
 * @route   GET /api/analytics
 * @desc    Get default analytics (redirects to monthly)
 * @access  Private
 */
router.get('/', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Return basic analytics structure for now
    const currentMonth = new Date().toISOString().substring(0, 7);
    
    const defaultAnalytics = {
      totalSpent: 0,
      transactionCount: 0,
      averageTransaction: 0,
      categories: [],
      dailySpending: [],
      trends: {
        spendingChange: 0,
        categoryTrends: []
      },
      month: currentMonth
    };
    
    res.json({
      success: true,
      data: defaultAnalytics,
      meta: {
        month: currentMonth,
        generatedAt: new Date().toISOString(),
        message: 'Basic analytics - upload receipts to see detailed insights'
      }
    });

  } catch (error) {
    console.error('Error getting default analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics',
      code: 'ANALYTICS_RETRIEVAL_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/monthly
 * @desc    Get monthly analytics for the authenticated user
 * @access  Private
 * @query   month (optional) - Month in format YYYY-MM, defaults to current month
 */
router.get('/monthly', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, cacheMiddleware('monthly', 10 * 60 * 1000), async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Parse target month from query parameter
    let targetMonth = new Date();
    if (req.query.month) {
      const [year, month] = req.query.month.split('-');
      targetMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
      
      if (isNaN(targetMonth.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid month format. Use YYYY-MM format.',
          code: 'INVALID_MONTH_FORMAT'
        });
      }
    }

    const analytics = await analyticsService.getMonthlyAnalytics(userId, targetMonth);
    
    res.json({
      success: true,
      data: analytics,
      meta: {
        month: targetMonth.toISOString().substring(0, 7),
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting monthly analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics',
      code: 'ANALYTICS_RETRIEVAL_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   POST /api/analytics/generate
 * @desc    Force regenerate analytics for the authenticated user
 * @access  Private
 * @body    month (optional) - Month in format YYYY-MM, defaults to current month
 */
router.post('/generate', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Parse target month from request body
    let targetMonth = new Date();
    if (req.body.month) {
      const [year, month] = req.body.month.split('-');
      targetMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
      
      if (isNaN(targetMonth.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid month format. Use YYYY-MM format.',
          code: 'INVALID_MONTH_FORMAT'
        });
      }
    }

    const analytics = await analyticsService.generateMonthlyAnalytics(userId, targetMonth, req.body.options || {});
    
    res.json({
      success: true,
      data: analytics,
      meta: {
        month: targetMonth.toISOString().substring(0, 7),
        generatedAt: new Date().toISOString(),
        forced: true
      }
    });

  } catch (error) {
    console.error('Error generating analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate analytics',
      code: 'ANALYTICS_GENERATION_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/comparison
 * @desc    Get comparison between current and previous month
 * @access  Private
 * @query   currentMonth (optional) - Current month in YYYY-MM format
 * @query   previousMonth (optional) - Previous month in YYYY-MM format
 */
router.get('/comparison', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, cacheMiddleware('comparison', 20 * 60 * 1000), async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Parse months from query parameters
    let currentMonth = new Date();
    let previousMonth = new Date();
    previousMonth.setMonth(previousMonth.getMonth() - 1);
    
    if (req.query.currentMonth) {
      const [year, month] = req.query.currentMonth.split('-');
      currentMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
    }
    
    if (req.query.previousMonth) {
      const [year, month] = req.query.previousMonth.split('-');
      previousMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
    }

    const comparison = await analyticsService.getMonthlyComparison(userId, currentMonth, previousMonth);
    
    res.json({
      success: true,
      data: comparison,
      meta: {
        currentMonth: currentMonth.toISOString().substring(0, 7),
        previousMonth: previousMonth.toISOString().substring(0, 7),
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting analytics comparison:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics comparison',
      code: 'ANALYTICS_COMPARISON_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/insights
 * @desc    Get AI-generated insights for the authenticated user with pagination
 * @access  Private
 * @query   month (optional) - Month in format YYYY-MM, defaults to current month
 * @query   page (optional) - Page number for pagination
 * @query   limit (optional) - Items per page (max 50)
 * @query   priority (optional) - Filter by priority: 'high', 'medium', 'low'
 */
router.get('/insights', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, paginationMiddleware({ limit: 10, maxLimit: 50 }), async (req, res) => {
  try {
    const userId = req.user.id;
    const { priority } = req.query;
    
    // Parse target month from query parameter
    let targetMonth = new Date();
    if (req.query.month) {
      const [year, month] = req.query.month.split('-');
      targetMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
    }

    const analytics = await analyticsService.getMonthlyAnalytics(userId, targetMonth);
    
    let insights = analytics.insights || [];
    let anomalies = analytics.anomalies || [];
    let trends = analytics.spendingTrends || [];
    
    // Filter by priority if specified
    if (priority && ['high', 'medium', 'low'].includes(priority)) {
      insights = insights.filter(insight => insight.priority === priority);
    }
    
    // Apply pagination to insights (main data)
    const paginatedInsights = paginateArray(insights, req.pagination);
    
    // Create base URL for pagination links
    const baseUrl = `${req.protocol}://${req.get('host')}${req.baseUrl}${req.path}`;
    
    const response = createPaginatedResponse(
      {
        insights: paginatedInsights,
        anomalies: anomalies.slice(0, 5), // Always show top 5 anomalies
        trends: trends.slice(0, 5) // Always show top 5 trends
      },
      req.pagination,
      insights.length,
      baseUrl,
      {
        month: targetMonth.toISOString().substring(0, 7),
        totalInsights: insights.length,
        totalAnomalies: anomalies.length,
        totalTrends: trends.length,
        priorityFilter: priority || 'all'
      }
    );
    
    res.json(response);

  } catch (error) {
    console.error('Error getting insights:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve insights',
      code: 'INSIGHTS_RETRIEVAL_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/trends
 * @desc    Get spending trends analysis for the authenticated user
 * @access  Private
 * @query   period (optional) - Analysis period: 'month', 'quarter', 'year', defaults to 'month'
 */
router.get('/trends', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, cacheMiddleware('trends', 30 * 60 * 1000), async (req, res) => {
  try {
    const userId = req.user.id;
    const period = req.query.period || 'month';
    
    let targetMonth = new Date();
    if (req.query.month) {
      const [year, month] = req.query.month.split('-');
      targetMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
    }

    // Get historical data based on period
    let monthsBack = 6; // Default for month period
    if (period === 'quarter') monthsBack = 12;
    else if (period === 'year') monthsBack = 24;

    const historicalData = await analyticsService.getHistoricalSpendingData(userId, targetMonth, monthsBack);
    const currentReceipts = await analyticsService.getReceiptsForAnalysis(userId, targetMonth);
    const trends = await analyticsService.analyzeSpendingTrends(userId, targetMonth, currentReceipts);
    
    res.json({
      success: true,
      data: {
        trends: trends,
        historicalData: historicalData.map(d => ({
          month: d.month.toISOString().substring(0, 7),
          totalSpending: d.totalSpending,
          categoryBreakdown: d.categoryBreakdown
        }))
      },
      meta: {
        period,
        dataPoints: historicalData.length,
        trendsCount: trends.length,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting trends:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve trends',
      code: 'TRENDS_RETRIEVAL_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/summary
 * @desc    Get quick analytics summary for dashboard
 * @access  Private
 */
router.get('/summary', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, async (req, res) => {
  try {
    const userId = req.user.id;
    const currentMonth = new Date();
    
    const analytics = await analyticsService.getMonthlyAnalytics(userId, currentMonth);
    
    // Extract key metrics for dashboard
    const summary = {
      totalSpending: analytics.totalSpending || 0,
      topCategory: analytics.categoryBreakdown ? 
        Object.entries(analytics.categoryBreakdown)
          .filter(([_, data]) => data.amount > 0)
          .sort(([_, a], [__, b]) => b.amount - a.amount)[0] : null,
      highPriorityInsights: analytics.insights?.filter(i => i.priority === 'high').length || 0,
      anomaliesCount: analytics.anomalies?.length || 0,
      averageDailySpending: analytics.averageDailySpending || 0,
      topMerchants: analytics.topMerchants?.slice(0, 3) || []
    };
    
    res.json({
      success: true,
      data: summary,
      meta: {
        month: currentMonth.toISOString().substring(0, 7),
        lastCalculated: analytics.lastCalculated,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting analytics summary:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics summary',
      code: 'SUMMARY_RETRIEVAL_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/budget-recommendations
 * @desc    Get AI-powered budget recommendations for the authenticated user
 * @access  Private
 * @query   month (optional) - Month in format YYYY-MM, defaults to current month
 */
router.get('/budget-recommendations', AuthMiddleware.authenticate, rateLimitMiddleware.analytics, cacheMiddleware('budget-recommendations', 20 * 60 * 1000), async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Parse target month from query parameter
    let targetMonth = new Date();
    if (req.query.month) {
      const [year, month] = req.query.month.split('-');
      targetMonth = new Date(parseInt(year), parseInt(month) - 1, 1);
      
      if (isNaN(targetMonth.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid month format. Use YYYY-MM format.',
          code: 'INVALID_MONTH_FORMAT'
        });
      }
    }

    // Get receipts for the specified month
    const receipts = await analyticsService.getReceiptsForAnalysis(userId, targetMonth);
    
    if (receipts.length === 0) {
      return res.json({
        success: true,
        data: {
          recommendations: [],
          message: 'No expenses found for this month. Start by uploading receipts to get personalized recommendations!'
        },
        meta: {
          month: targetMonth.toISOString().substring(0, 7),
          receiptsAnalyzed: 0,
          generatedAt: new Date().toISOString()
        }
      });
    }

    // Generate budget recommendations
    const recommendations = await analyticsService.generateBudgetRecommendations(userId, receipts);
    
    // Calculate total potential savings
    const totalPotentialSavings = recommendations.reduce((sum, rec) => 
      sum + (rec.estimatedSavings || 0), 0
    );

    // Sort recommendations by priority and potential savings
    const sortedRecommendations = recommendations.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return (b.estimatedSavings || 0) - (a.estimatedSavings || 0);
    });
    
    res.json({
      success: true,
      data: {
        recommendations: sortedRecommendations,
        summary: {
          totalRecommendations: recommendations.length,
          totalPotentialSavings: Math.round(totalPotentialSavings * 100) / 100,
          highPriorityCount: recommendations.filter(r => r.priority === 'high').length,
          actionableCount: recommendations.filter(r => r.actionable).length
        }
      },
      meta: {
        month: targetMonth.toISOString().substring(0, 7),
        receiptsAnalyzed: receipts.length,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error getting budget recommendations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve budget recommendations',
      code: 'BUDGET_RECOMMENDATIONS_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   GET /api/analytics/cache/stats
 * @desc    Get cache statistics (for debugging and monitoring)
 * @access  Private
 */
router.get('/cache/stats', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const stats = cacheManager.getStats();
    
    res.json({
      success: true,
      data: {
        cache: {
          enabled: cacheManager.isEnabled(),
          ...stats
        }
      },
      meta: {
        generatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error getting cache stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve cache statistics',
      code: 'CACHE_STATS_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * @route   DELETE /api/analytics/cache
 * @desc    Clear user's analytics cache
 * @access  Private
 */
router.delete('/cache', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const deletedCount = cacheManager.deleteUserCache(userId);
    
    res.json({
      success: true,
      data: {
        message: `Cleared ${deletedCount} cache entries`,
        deletedCount
      },
      meta: {
        userId,
        generatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error clearing user cache:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clear user cache',
      code: 'CACHE_CLEAR_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;