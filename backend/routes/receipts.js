/**
 * Receipt Routes
 * Handles receipt management and AI-powered categorization
 */

const express = require('express');
const AuthMiddleware = require('../middleware/auth');
const Receipt = require('../models/Receipt');
const CategorizationService = require('../services/categorizationService');

const router = express.Router();
const categorizationService = new CategorizationService();

/**
 * GET /api/receipts
 * Get all receipts for the authenticated user
 */
router.get('/', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      category, 
      status, 
      startDate, 
      endDate,
      sortBy = 'date',
      sortOrder = 'desc'
    } = req.query;

    // Build filter criteria
    const filter = { userId: req.user.id };
    
    if (category && category !== 'all') {
      filter.category = category;
    }
    
    if (status && status !== 'all') {
      filter.status = status;
    }
    
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    // Build sort criteria
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const receipts = await Receipt.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    // Get total count for pagination
    const total = await Receipt.countDocuments(filter);

    res.json({
      success: true,
      data: {
        receipts,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Get receipts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve receipts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * GET /api/receipts/:id
 * Get a specific receipt by ID
 */
router.get('/:id', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const receipt = await Receipt.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found'
      });
    }

    res.json({
      success: true,
      data: receipt
    });

  } catch (error) {
    console.error('Get receipt error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve receipt',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * PUT /api/receipts/:id/categorize
 * AI-powered categorization of a receipt
 */
router.put('/:id/categorize', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      forceRecategorize = false,
      allowMediumConfidence = true,
      requireManualReview = false,
      preferredCategories = null
    } = req.body;

    console.log(`🔄 Categorizing receipt ${id} for user ${req.user.id}`);

    // Find the receipt
    const receipt = await Receipt.findOne({
      _id: id,
      userId: req.user.id
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found'
      });
    }

    // Check if already categorized and not forcing recategorization
    if (receipt.category && receipt.category !== 'other' && !forceRecategorize) {
      return res.json({
        success: true,
        message: 'Receipt already categorized',
        data: {
          receiptId: receipt._id,
          category: receipt.category,
          alreadyCategorized: true,
          confidence: receipt.extractedData?.confidence || null
        }
      });
    }

    // Prepare categorization options
    const categorizationOptions = {
      allowMediumConfidence,
      requireManualReview,
      categories: preferredCategories,
      startTime: Date.now()
    };

    // Perform AI categorization
    const categorizationResult = await categorizationService.categorizeExpense(
      receipt.toObject(),
      categorizationOptions
    );

    // Update receipt with categorization results
    const updateData = {
      category: categorizationResult.category,
      'extractedData.confidence': categorizationResult.confidence.score,
      'extractedData.categorizationDetails': {
        method: 'ai_powered',
        timestamp: new Date(),
        confidenceLevel: categorizationResult.confidence.level,
        suggestions: Object.keys(categorizationResult.suggestions).slice(0, 3), // Top 3 suggestions
        appliedLearning: categorizationResult.appliedLearning
      }
    };

    // If confidence is low, mark for manual review
    if (categorizationResult.confidence.level === 'low' || 
        categorizationResult.confidence.level === 'very_low') {
      updateData.status = 'manual_review';
    } else if (receipt.status === 'pending' || receipt.status === 'processing') {
      updateData.status = 'processed';
    }

    const updatedReceipt = await Receipt.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    console.log(`✅ Receipt categorized: ${categorizationResult.category} (${categorizationResult.confidence.percentage}% confidence)`);

    res.json({
      success: true,
      message: 'Receipt categorized successfully',
      data: {
        receiptId: updatedReceipt._id,
        category: updatedReceipt.category,
        categoryName: categorizationResult.suggestions[categorizationResult.category]?.categoryName || categorizationResult.category,
        confidence: categorizationResult.confidence,
        suggestions: categorizationResult.suggestions,
        appliedLearning: categorizationResult.appliedLearning,
        requiresReview: categorizationResult.requiresReview || false,
        recommendations: categorizationResult.recommendations,
        processingDetails: categorizationResult.processingDetails
      }
    });

  } catch (error) {
    console.error('Categorization error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to categorize receipt',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * PUT /api/receipts/:id/correct-category
 * Learn from user manual category corrections
 */
router.put('/:id/correct-category', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { newCategory, reason } = req.body;

    if (!newCategory) {
      return res.status(400).json({
        success: false,
        message: 'New category is required'
      });
    }

    // Validate category
    if (!Object.keys(require('../config/categorization').EXPENSE_CATEGORIES).includes(newCategory)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category provided'
      });
    }

    // Find the receipt
    const receipt = await Receipt.findOne({
      _id: id,
      userId: req.user.id
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found'
      });
    }

    const oldCategory = receipt.category;

    // Update receipt with manual correction
    const updatedReceipt = await Receipt.findByIdAndUpdate(
      id,
      {
        category: newCategory,
        manuallyEdited: true,
        'extractedData.manualCorrection': {
          oldCategory,
          newCategory,
          reason: reason || 'Manual correction',
          correctedAt: new Date(),
          correctedBy: req.user.id
        }
      },
      { new: true, runValidators: true }
    );

    // Learn from this correction for future categorizations
    const learningResult = await categorizationService.learnFromCorrection(
      receipt.toObject(),
      oldCategory,
      newCategory,
      req.user.id
    );

    console.log(`📚 Category correction learned: ${oldCategory} → ${newCategory} for merchant: ${receipt.merchantName}`);

    res.json({
      success: true,
      message: 'Category corrected and learned for future categorizations',
      data: {
        receiptId: updatedReceipt._id,
        oldCategory,
        newCategory,
        learning: learningResult
      }
    });

  } catch (error) {
    console.error('Category correction error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to correct category',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * POST /api/receipts/batch-categorize
 * Batch categorization of multiple receipts
 */
router.post('/batch-categorize', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { 
      receiptIds, 
      allowMediumConfidence = true,
      batchSize = 10
    } = req.body;

    if (!receiptIds || !Array.isArray(receiptIds) || receiptIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Receipt IDs array is required'
      });
    }

    console.log(`🔄 Starting batch categorization for ${receiptIds.length} receipts`);

    // Find all receipts
    const receipts = await Receipt.find({
      _id: { $in: receiptIds },
      userId: req.user.id
    }).lean();

    if (receipts.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No valid receipts found'
      });
    }

    // Perform batch categorization
    const batchResult = await categorizationService.batchCategorize(
      receipts,
      { allowMediumConfidence, batchSize }
    );

    // Update receipts in database
    const updatePromises = batchResult.results
      .filter(result => !result.error)
      .map(result => 
        Receipt.findByIdAndUpdate(
          result.receiptId,
          {
            category: result.category,
            'extractedData.confidence': result.confidence.score,
            'extractedData.categorizationDetails': {
              method: 'ai_powered_batch',
              timestamp: new Date(),
              confidenceLevel: result.confidence.level
            }
          },
          { new: false }
        )
      );

    await Promise.allSettled(updatePromises);

    console.log(`✅ Batch categorization completed: ${batchResult.successful}/${batchResult.total} successful`);

    res.json({
      success: true,
      message: 'Batch categorization completed',
      data: batchResult
    });

  } catch (error) {
    console.error('Batch categorization error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to batch categorize receipts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * GET /api/receipts/categorization/analytics
 * Get categorization analytics for the user
 */
router.get('/categorization/analytics', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const dateRange = {};
    if (startDate) dateRange.start = new Date(startDate);
    if (endDate) dateRange.end = new Date(endDate);

    const analytics = await categorizationService.getCategorizationAnalytics(
      req.user.id,
      dateRange
    );

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate analytics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * PUT /api/receipts/:id
 * Update receipt details
 */
router.put('/:id', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Remove fields that shouldn't be directly updated
    delete updateData._id;
    delete updateData.userId;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    const receipt = await Receipt.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { ...updateData, manuallyEdited: true },
      { new: true, runValidators: true }
    );

    if (!receipt) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found'
      });
    }

    res.json({
      success: true,
      message: 'Receipt updated successfully',
      data: receipt
    });

  } catch (error) {
    console.error('Update receipt error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update receipt',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * DELETE /api/receipts/:id
 * Delete a receipt
 */
router.delete('/:id', AuthMiddleware.authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const receipt = await Receipt.findOneAndDelete({
      _id: id,
      userId: req.user.id
    });

    if (!receipt) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found'
      });
    }

    res.json({
      success: true,
      message: 'Receipt deleted successfully',
      data: { deletedId: id }
    });

  } catch (error) {
    console.error('Delete receipt error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete receipt',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;