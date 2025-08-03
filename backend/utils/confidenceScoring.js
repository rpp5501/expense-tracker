/**
 * Confidence Scoring Algorithm for Expense Categorization
 * Analyzes multiple factors to determine categorization confidence
 */

const { EXPENSE_CATEGORIES, CLASSIFICATION_RULES, CATEGORIZATION_HELPERS } = require('../config/categorization');

class ConfidenceScorer {
  constructor() {
    this.weights = CLASSIFICATION_RULES.weights;
    this.thresholds = CLASSIFICATION_RULES.confidenceThresholds;
    this.fallbackRules = CLASSIFICATION_RULES.fallbackRules;
  }

  /**
   * Calculate overall confidence score for a receipt categorization
   * @param {Object} receiptData - Receipt data including merchant, items, amount
   * @param {string} suggestedCategory - The category being evaluated
   * @returns {Object} Confidence analysis with score and breakdown
   */
  calculateConfidence(receiptData, suggestedCategory) {
    try {
      const category = EXPENSE_CATEGORIES[suggestedCategory];
      if (!category) {
        return this.createConfidenceResult(0, 'invalid_category', {});
      }

      // Extract relevant data
      const {
        merchantName = '',
        extractedData = {},
        amount = 0,
        items = extractedData.items || []
      } = receiptData;

      // Calculate individual confidence components
      const merchantScore = this.calculateMerchantConfidence(merchantName, category);
      const itemScore = this.calculateItemConfidence(items, category);
      const amountScore = this.calculateAmountConfidence(amount, suggestedCategory);
      const contextScore = this.calculateContextConfidence(receiptData, category);

      // Calculate weighted overall confidence
      const overallConfidence = (
        merchantScore * this.weights.merchantMatch +
        itemScore * this.weights.itemMatch +
        amountScore * this.weights.amountPattern +
        contextScore * this.weights.contextMatch
      );

      // Apply confidence adjustments
      const adjustedConfidence = this.applyConfidenceAdjustments(
        overallConfidence, 
        receiptData, 
        suggestedCategory
      );

      // Determine confidence level
      const confidenceLevel = this.determineConfidenceLevel(adjustedConfidence);

      // Create detailed breakdown
      const breakdown = {
        merchant: {
          score: merchantScore,
          weight: this.weights.merchantMatch,
          contribution: merchantScore * this.weights.merchantMatch
        },
        items: {
          score: itemScore,
          weight: this.weights.itemMatch,
          contribution: itemScore * this.weights.itemMatch
        },
        amount: {
          score: amountScore,
          weight: this.weights.amountPattern,
          contribution: amountScore * this.weights.amountPattern
        },
        context: {
          score: contextScore,
          weight: this.weights.contextMatch,
          contribution: contextScore * this.weights.contextMatch
        },
        adjustments: this.getConfidenceAdjustments(receiptData, suggestedCategory),
        finalScore: adjustedConfidence,
        level: confidenceLevel
      };

      return this.createConfidenceResult(adjustedConfidence, confidenceLevel, breakdown);

    } catch (error) {
      console.error('Error calculating confidence score:', error);
      return this.createConfidenceResult(0, 'error', { error: error.message });
    }
  }

  /**
   * Calculate confidence based on merchant name matching
   */
  calculateMerchantConfidence(merchantName, category) {
    if (!merchantName) return 0;

    // Direct pattern matching
    const patternScore = CATEGORIZATION_HELPERS.calculatePatternScore(
      merchantName, 
      category.merchantPatterns
    );

    // Keyword matching
    const keywordScore = CATEGORIZATION_HELPERS.calculateKeywordScore(
      merchantName, 
      category.keywords
    );

    // Combine scores with pattern matching having higher weight
    return Math.max(patternScore, keywordScore * 0.7);
  }

  /**
   * Calculate confidence based on purchased items
   */
  calculateItemConfidence(items, category) {
    if (!items || items.length === 0) return 0;

    let totalScore = 0;
    let itemCount = 0;

    for (const item of items) {
      if (item.name) {
        const itemName = item.name;
        
        // Pattern matching for item names
        const patternScore = CATEGORIZATION_HELPERS.calculatePatternScore(
          itemName, 
          category.itemPatterns
        );

        // Keyword matching for item names
        const keywordScore = CATEGORIZATION_HELPERS.calculateKeywordScore(
          itemName, 
          category.keywords
        );

        // Take the higher score for this item
        totalScore += Math.max(patternScore, keywordScore * 0.8);
        itemCount++;
      }
    }

    return itemCount > 0 ? totalScore / itemCount : 0;
  }

  /**
   * Calculate confidence based on amount patterns
   */
  calculateAmountConfidence(amount, category) {
    if (!amount || amount <= 0) return 0;

    return CATEGORIZATION_HELPERS.checkAmountPattern(amount, category);
  }

  /**
   * Calculate confidence based on contextual clues
   */
  calculateContextConfidence(receiptData, category) {
    let contextScore = 0;
    const factors = [];

    // Time-based patterns (e.g., grocery shopping on weekends)
    if (receiptData.date) {
      const dayOfWeek = new Date(receiptData.date).getDay();
      const hour = new Date(receiptData.date).getHours();
      
      // Weekend grocery shopping boost
      if (category.name === 'Groceries' && (dayOfWeek === 0 || dayOfWeek === 6)) {
        contextScore += 0.1;
        factors.push('weekend_grocery_pattern');
      }
      
      // Evening dining boost
      if (category.name === 'Dining Out' && hour >= 18 && hour <= 22) {
        contextScore += 0.1;
        factors.push('evening_dining_pattern');
      }
      
      // Morning coffee/fuel boost
      if ((category.name === 'Dining Out' || category.name === 'Fuel & Gas') && 
          hour >= 6 && hour <= 9) {
        contextScore += 0.05;
        factors.push('morning_routine_pattern');
      }
    }

    // Tax patterns (some categories typically include tax)
    if (receiptData.extractedData?.tax > 0) {
      const taxableCategories = ['shopping', 'dining', 'fuel', 'entertainment'];
      if (taxableCategories.includes(category.name.toLowerCase())) {
        contextScore += 0.05;
        factors.push('tax_pattern_match');
      }
    }

    // Tip patterns (typically dining and services)
    if (receiptData.extractedData?.tip > 0) {
      const tippableCategories = ['dining', 'personal', 'travel'];
      if (tippableCategories.some(cat => category.name.toLowerCase().includes(cat))) {
        contextScore += 0.1;
        factors.push('tip_pattern_match');
      }
    }

    return Math.min(contextScore, 1); // Cap at 1.0
  }

  /**
   * Apply various adjustments to the base confidence score
   */
  applyConfidenceAdjustments(baseConfidence, receiptData, category) {
    let adjustedConfidence = baseConfidence;
    
    // High amount penalty (requires more scrutiny)
    if (receiptData.amount > this.fallbackRules.highAmount) {
      adjustedConfidence *= 0.9;
    }

    // Very low amount boost (likely correct for small purchases)
    if (receiptData.amount < 5) {
      adjustedConfidence *= 1.1;
    }

    // Round number penalty (might be estimated)
    if (receiptData.amount % 10 === 0 && receiptData.amount >= 50) {
      adjustedConfidence *= 0.95;
    }

    // Multiple items boost confidence for appropriate categories
    const itemCount = receiptData.extractedData?.items?.length || 0;
    if (itemCount > 3) {
      const multiItemCategories = ['groceries', 'shopping'];
      if (multiItemCategories.includes(category)) {
        adjustedConfidence *= 1.05;
      }
    }

    // Manual edit penalty (user has corrected before)
    if (receiptData.manuallyEdited) {
      adjustedConfidence *= 0.8;
    }

    // Ensure confidence stays within bounds
    return Math.max(0, Math.min(1, adjustedConfidence));
  }

  /**
   * Get details about confidence adjustments applied
   */
  getConfidenceAdjustments(receiptData, category) {
    const adjustments = [];
    
    if (receiptData.amount > this.fallbackRules.highAmount) {
      adjustments.push({ type: 'high_amount_penalty', factor: 0.9 });
    }
    
    if (receiptData.amount < 5) {
      adjustments.push({ type: 'low_amount_boost', factor: 1.1 });
    }
    
    if (receiptData.amount % 10 === 0 && receiptData.amount >= 50) {
      adjustments.push({ type: 'round_number_penalty', factor: 0.95 });
    }
    
    const itemCount = receiptData.extractedData?.items?.length || 0;
    if (itemCount > 3) {
      const multiItemCategories = ['groceries', 'shopping'];
      if (multiItemCategories.includes(category)) {
        adjustments.push({ type: 'multi_item_boost', factor: 1.05 });
      }
    }
    
    if (receiptData.manuallyEdited) {
      adjustments.push({ type: 'manual_edit_penalty', factor: 0.8 });
    }
    
    return adjustments;
  }

  /**
   * Determine confidence level based on score
   */
  determineConfidenceLevel(score) {
    if (score >= this.thresholds.high) return 'high';
    if (score >= this.thresholds.medium) return 'medium';
    if (score >= this.thresholds.low) return 'low';
    return 'very_low';
  }

  /**
   * Create standardized confidence result object
   */
  createConfidenceResult(score, level, breakdown) {
    return {
      score: Math.round(score * 1000) / 1000, // Round to 3 decimal places
      level,
      percentage: Math.round(score * 100),
      breakdown,
      recommendations: this.getRecommendations(level, score),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Get recommendations based on confidence level
   */
  getRecommendations(level, score) {
    switch (level) {
      case 'high':
        return {
          action: 'auto_categorize',
          message: 'High confidence - automatically categorize',
          userAction: 'none'
        };
      case 'medium':
        return {
          action: 'suggest_with_review',
          message: 'Medium confidence - suggest category for user review',
          userAction: 'review_and_confirm'
        };
      case 'low':
        return {
          action: 'manual_review',
          message: 'Low confidence - requires manual categorization',
          userAction: 'manual_categorization'
        };
      default:
        return {
          action: 'manual_required',
          message: 'Very low confidence - manual categorization required',
          userAction: 'manual_categorization_required'
        };
    }
  }

  /**
   * Batch calculate confidence for multiple category suggestions
   */
  calculateMultipleConfidences(receiptData, categories) {
    const results = {};
    
    for (const category of categories) {
      results[category] = this.calculateConfidence(receiptData, category);
    }
    
    // Sort by confidence score
    const sortedResults = Object.entries(results)
      .sort(([,a], [,b]) => b.score - a.score)
      .reduce((obj, [key, value]) => {
        obj[key] = value;
        return obj;
      }, {});
    
    return sortedResults;
  }
}

module.exports = ConfidenceScorer;