/**
 * AI-Powered Expense Categorization Service
 * Main service for intelligent expense categorization with confidence scoring
 */

const { EXPENSE_CATEGORIES, CLASSIFICATION_RULES } = require('../config/categorization');
const ConfidenceScorer = require('../utils/confidenceScoring');
const Receipt = require('../models/Receipt');
const LearningService = require('./learningService');

class CategorizationService {
  constructor() {
    this.confidenceScorer = new ConfidenceScorer();
    this.learningService = new LearningService();
    this.categories = Object.keys(EXPENSE_CATEGORIES);
    this.fallbackRules = CLASSIFICATION_RULES.fallbackRules;
  }

  /**
   * Categorize a single receipt with confidence scoring
   * @param {Object} receiptData - Receipt data from OCR or manual input
   * @param {Object} options - Options for categorization behavior
   * @returns {Object} Categorization result with confidence analysis
   */
  async categorizeExpense(receiptData, options = {}) {
    try {
      console.log(`🔄 Starting categorization for receipt: ${receiptData.merchantName || 'Unknown'}`);
      
      // Validate input data
      const validationResult = this.validateReceiptData(receiptData);
      if (!validationResult.isValid) {
        throw new Error(`Invalid receipt data: ${validationResult.errors.join(', ')}`);
      }

      // Get category suggestions with confidence scores
      const suggestions = await this.generateCategorySuggestions(receiptData, options);
      
      // Select the best category based on confidence and rules
      const bestCategory = this.selectBestCategory(suggestions, receiptData, options);
      
      // Apply learning from previous user corrections
      const learnedCategory = await this.applyLearnedPatterns(receiptData, bestCategory);
      
      // Create final categorization result
      const result = {
        receiptId: receiptData.id || receiptData._id,
        category: learnedCategory.category,
        confidence: learnedCategory.confidence,
        suggestions: suggestions,
        appliedLearning: learnedCategory.appliedLearning,
        processingDetails: {
          timestamp: new Date().toISOString(),
          method: 'ai_powered_categorization',
          version: '1.0.0',
          processingTime: Date.now() - (options.startTime || Date.now())
        },
        recommendations: this.generateRecommendations(learnedCategory, suggestions)
      };

      console.log(`✅ Categorization completed: ${result.category} (${result.confidence.percentage}% confidence)`);
      
      return result;

    } catch (error) {
      console.error('❌ Categorization failed:', error.message);
      return this.createErrorResult(receiptData, error);
    }
  }

  /**
   * Generate multiple category suggestions with confidence scores
   */
  async generateCategorySuggestions(receiptData, options = {}) {
    const suggestions = {};
    const categoriesToTest = options.categories || this.categories;

    // Test each category and calculate confidence
    for (const categoryKey of categoriesToTest) {
      const confidence = this.confidenceScorer.calculateConfidence(receiptData, categoryKey);
      
      suggestions[categoryKey] = {
        category: categoryKey,
        categoryName: EXPENSE_CATEGORIES[categoryKey].name,
        confidence: confidence,
        rank: 0 // Will be set after sorting
      };
    }

    // Sort suggestions by confidence score
    const sortedSuggestions = Object.entries(suggestions)
      .sort(([,a], [,b]) => b.confidence.score - a.confidence.score)
      .reduce((obj, [key, value], index) => {
        value.rank = index + 1;
        obj[key] = value;
        return obj;
      }, {});

    return sortedSuggestions;
  }

  /**
   * Select the best category based on confidence rules and thresholds
   */
  selectBestCategory(suggestions, receiptData, options) {
    const sortedCategories = Object.values(suggestions)
      .sort((a, b) => b.confidence.score - a.confidence.score);

    if (sortedCategories.length === 0) {
      return {
        category: this.fallbackRules.defaultCategory,
        confidence: this.confidenceScorer.createConfidenceResult(
          this.fallbackRules.unknownMerchant, 
          'very_low', 
          { reason: 'no_suggestions' }
        )
      };
    }

    const topSuggestion = sortedCategories[0];
    
    // Apply selection rules based on confidence level
    if (topSuggestion.confidence.level === 'high' && !options.requireManualReview) {
      return {
        category: topSuggestion.category,
        confidence: topSuggestion.confidence,
        selectionReason: 'high_confidence_auto_select'
      };
    }
    
    if (topSuggestion.confidence.level === 'medium' && options.allowMediumConfidence) {
      return {
        category: topSuggestion.category,
        confidence: topSuggestion.confidence,
        selectionReason: 'medium_confidence_allowed'
      };
    }

    // For low confidence or manual review required, return the top suggestion
    // but mark it as requiring review
    return {
      category: topSuggestion.category,
      confidence: topSuggestion.confidence,
      selectionReason: 'requires_manual_review',
      requiresReview: true
    };
  }

  /**
   * Apply learned patterns from previous user corrections
   */
  async applyLearnedPatterns(receiptData, categoryResult) {
    try {
      // Get learned patterns from the learning service
      const learnedPatterns = await this.learningService.getLearnedPatterns(receiptData);
      
      if (Object.keys(learnedPatterns).length === 0) {
        return {
          category: categoryResult.category,
          confidence: categoryResult.confidence,
          appliedLearning: null
        };
      }

      // Get the top learned category
      const topLearnedCategory = Object.keys(learnedPatterns)[0];
      const topPatternData = learnedPatterns[topLearnedCategory];
      
      // Apply learned pattern if confidence is high enough
      if (topPatternData.confidence >= 0.7 && topPatternData.score > 0.5) {
        // Boost confidence when applying learned patterns
        const confidenceBoost = Math.min(0.3, topPatternData.confidence * 0.4);
        const adjustedScore = Math.min(categoryResult.confidence.score + confidenceBoost, 1.0);
        
        const adjustedConfidence = this.confidenceScorer.createConfidenceResult(
          adjustedScore,
          this.confidenceScorer.determineConfidenceLevel(adjustedScore),
          {
            ...categoryResult.confidence.breakdown,
            learnedPatterns: {
              applied: true,
              topCategory: topLearnedCategory,
              confidence: topPatternData.confidence,
              score: topPatternData.score,
              patternCount: topPatternData.patterns.length
            }
          }
        );

        return {
          category: topLearnedCategory,
          confidence: adjustedConfidence,
          appliedLearning: {
            type: 'learned_patterns',
            category: topLearnedCategory,
            confidence: topPatternData.confidence,
            score: topPatternData.score,
            patterns: topPatternData.patterns.map(p => ({
              type: p.patternType,
              confidence: p.confidence,
              corrections: p.statistics.totalCorrections
            }))
          }
        };
      }

      // Learned patterns exist but confidence is not high enough
      return {
        category: categoryResult.category,
        confidence: categoryResult.confidence,
        appliedLearning: {
          type: 'learned_patterns_low_confidence',
          availablePatterns: Object.keys(learnedPatterns),
          topSuggestion: {
            category: topLearnedCategory,
            confidence: topPatternData.confidence,
            score: topPatternData.score
          }
        }
      };

    } catch (error) {
      console.error('Error applying learned patterns:', error);
      return {
        category: categoryResult.category,
        confidence: categoryResult.confidence,
        appliedLearning: null
      };
    }
  }

  /**
   * Learn from user corrections to improve future categorizations
   */
  async learnFromCorrection(receiptData, oldCategory, newCategory, userId) {
    try {
      console.log(`📚 Learning from correction: ${oldCategory} → ${newCategory}`);
      
      // Use the learning service for comprehensive learning
      const learningResult = await this.learningService.learnFromCorrection(
        receiptData,
        oldCategory,
        newCategory,
        userId
      );

      // Update prediction accuracy if there was an old AI prediction
      if (oldCategory && oldCategory !== 'other') {
        await this.learningService.updatePredictionAccuracy(
          receiptData,
          oldCategory,
          false // The AI prediction was incorrect
        );
      }

      console.log(`✅ Learning completed: ${learningResult.totalPatterns} patterns affected`);
      
      return {
        success: true,
        ...learningResult
      };

    } catch (error) {
      console.error('❌ Learning from correction failed:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Batch categorize multiple receipts
   */
  async batchCategorize(receipts, options = {}) {
    const results = [];
    const batchSize = options.batchSize || 10;
    
    console.log(`🔄 Starting batch categorization for ${receipts.length} receipts`);

    for (let i = 0; i < receipts.length; i += batchSize) {
      const batch = receipts.slice(i, i + batchSize);
      const batchPromises = batch.map(receipt => 
        this.categorizeExpense(receipt, { ...options, batchMode: true })
      );
      
      const batchResults = await Promise.allSettled(batchPromises);
      
      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push(this.createErrorResult(batch[index], result.reason));
        }
      });

      // Add small delay between batches to avoid overwhelming the system
      if (i + batchSize < receipts.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log(`✅ Batch categorization completed: ${results.length} receipts processed`);
    
    return {
      total: receipts.length,
      processed: results.length,
      successful: results.filter(r => !r.error).length,
      failed: results.filter(r => r.error).length,
      results
    };
  }

  /**
   * Get categorization analytics for a user
   */
  async getCategorizationAnalytics(userId, dateRange = {}) {
    try {
      const startDate = dateRange.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
      const endDate = dateRange.end || new Date();

      const receipts = await Receipt.findByUserAndDateRange(userId, startDate, endDate);
      
      const analytics = {
        totalReceipts: receipts.length,
        categorizedReceipts: 0,
        highConfidenceCount: 0,
        mediumConfidenceCount: 0,
        lowConfidenceCount: 0,
        manuallyEditedCount: 0,
        categoryBreakdown: {},
        avgConfidenceScore: 0,
        learningAnalytics: null
      };

      let totalConfidence = 0;

      receipts.forEach(receipt => {
        if (receipt.category && receipt.category !== 'other') {
          analytics.categorizedReceipts++;
          
          // This would typically be stored with the receipt
          const confidence = receipt.extractedData?.confidence || 0.5;
          totalConfidence += confidence;
          
          if (confidence >= 0.8) analytics.highConfidenceCount++;
          else if (confidence >= 0.6) analytics.mediumConfidenceCount++;
          else analytics.lowConfidenceCount++;
          
          if (receipt.manuallyEdited) analytics.manuallyEditedCount++;
          
          analytics.categoryBreakdown[receipt.category] = 
            (analytics.categoryBreakdown[receipt.category] || 0) + 1;
        }
      });

      analytics.avgConfidenceScore = analytics.categorizedReceipts > 0 
        ? totalConfidence / analytics.categorizedReceipts 
        : 0;

      // Add learning analytics
      try {
        analytics.learningAnalytics = await this.learningService.getLearningAnalytics(userId);
      } catch (error) {
        console.error('Error getting learning analytics:', error);
        analytics.learningAnalytics = null;
      }

      return analytics;

    } catch (error) {
      console.error('Error generating categorization analytics:', error);
      throw error;
    }
  }

  /**
   * Helper methods
   */
  validateReceiptData(receiptData) {
    const errors = [];
    
    if (!receiptData) {
      errors.push('Receipt data is required');
    } else {
      if (!receiptData.merchantName && !receiptData.extractedData?.merchantName) {
        errors.push('Merchant name is required');
      }
      if (!receiptData.amount || receiptData.amount <= 0) {
        errors.push('Valid amount is required');
      }
    }

    return { isValid: errors.length === 0, errors };
  }

  normalizeMerchantName(merchantName) {
    if (!merchantName) return '';
    return merchantName.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 20); // Limit length for consistency
  }

  createErrorResult(receiptData, error) {
    return {
      receiptId: receiptData?.id || receiptData?._id || 'unknown',
      category: this.fallbackRules.defaultCategory,
      confidence: this.confidenceScorer.createConfidenceResult(0, 'error', { error: error.message }),
      error: error.message,
      processingDetails: {
        timestamp: new Date().toISOString(),
        method: 'error_fallback',
        version: '1.0.0'
      }
    };
  }

  generateRecommendations(categoryResult, suggestions) {
    const recommendations = [];
    
    if (categoryResult.requiresReview) {
      recommendations.push({
        type: 'manual_review',
        message: 'This categorization requires manual review due to low confidence',
        priority: 'high'
      });
    }

    if (categoryResult.confidence.level === 'medium') {
      const alternativeCategories = Object.values(suggestions)
        .filter(s => s.rank <= 3 && s.category !== categoryResult.category)
        .map(s => s.categoryName);
      
      if (alternativeCategories.length > 0) {
        recommendations.push({
          type: 'alternative_categories',
          message: `Consider these alternative categories: ${alternativeCategories.join(', ')}`,
          priority: 'medium'
        });
      }
    }

    return recommendations;
  }


}

module.exports = CategorizationService;