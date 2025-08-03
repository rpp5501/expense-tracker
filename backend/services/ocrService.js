const LlamaAPIClient = require('../config/llama');
const fs = require('fs').promises;
const path = require('path');

class OCRService {
  constructor() {
    this.llamaClient = new LlamaAPIClient();
    this.supportedFormats = ['.jpg', '.jpeg', '.png', '.pdf', '.webp'];
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.processing = new Map(); // Track ongoing processing to prevent duplicates
  }

  /**
   * Validate image file before processing
   */
  validateImageFile(filePath, fileSize) {
    const errors = [];

    // Check file size
    if (fileSize > this.maxFileSize) {
      errors.push(`File size (${Math.round(fileSize / 1024 / 1024)}MB) exceeds maximum allowed size (${Math.round(this.maxFileSize / 1024 / 1024)}MB)`);
    }

    // Check file extension
    const ext = path.extname(filePath).toLowerCase();
    if (!this.supportedFormats.includes(ext)) {
      errors.push(`File format ${ext} is not supported. Supported formats: ${this.supportedFormats.join(', ')}`);
    }

    // Check if file exists
    try {
      require('fs').accessSync(filePath);
    } catch (error) {
      errors.push('File does not exist or is not accessible');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Convert file to base64 for API transmission
   */
  async fileToBase64(filePath) {
    try {
      const fileBuffer = await fs.readFile(filePath);
      return fileBuffer.toString('base64');
    } catch (error) {
      throw new Error(`Failed to read file: ${error.message}`);
    }
  }

  /**
   * Process receipt image and extract structured data
   */
  async processReceipt(filePath, options = {}) {
    const processingId = `${filePath}-${Date.now()}`;
    
    try {
      // Prevent duplicate processing
      if (this.processing.has(filePath)) {
        throw new Error('File is already being processed');
      }
      this.processing.set(filePath, processingId);

      console.log(`🔍 Starting OCR processing for: ${path.basename(filePath)}`);
      
      // Get file stats for validation
      const stats = await fs.stat(filePath);
      
      // Validate file
      const validation = this.validateImageFile(filePath, stats.size);
      if (!validation.isValid) {
        throw new Error(`File validation failed: ${validation.errors.join(', ')}`);
      }

      // Convert to base64
      const base64Data = await this.fileToBase64(filePath);
      
      // Extract data using Llama API
      const extractionType = options.quick ? 'quick' : 'full';
      const rawData = await this.llamaClient.extractReceiptData(base64Data, extractionType);
      
      // Process and validate extracted data
      const processedData = this.processExtractedData(rawData, {
        filePath,
        fileSize: stats.size,
        extractionType
      });

      console.log(`✅ OCR processing completed for: ${path.basename(filePath)}`);
      
      return processedData;

    } catch (error) {
      console.error(`❌ OCR processing failed for: ${path.basename(filePath)}`, error.message);
      throw error;
    } finally {
      // Clean up processing tracker
      this.processing.delete(filePath);
    }
  }

  /**
   * Process and validate extracted data
   */
  processExtractedData(rawData, metadata) {
    const processed = {
      // Core receipt data
      merchant: this.processMerchantData(rawData.merchant),
      transaction: this.processTransactionData(rawData.transaction),
      items: this.processItemsData(rawData.items || []),
      
      // Metadata
      extraction: {
        confidence: this.validateConfidence(rawData.confidence),
        model_used: rawData.model_used,
        extracted_at: rawData.extracted_at,
        extraction_type: metadata.extractionType,
        api_usage: rawData.usage
      },
      
      // File metadata
      file: {
        path: metadata.filePath,
        name: path.basename(metadata.filePath),
        size: metadata.fileSize,
        processed_at: new Date().toISOString()
      },
      
      // Data quality metrics
      quality: this.assessDataQuality(rawData)
    };

    return processed;
  }

  /**
   * Process merchant data with validation
   */
  processMerchantData(merchant) {
    if (!merchant) return null;

    return {
      name: this.sanitizeString(merchant.name),
      address: this.sanitizeString(merchant.address),
      phone: this.sanitizePhoneNumber(merchant.phone)
    };
  }

  /**
   * Process transaction data with validation
   */
  processTransactionData(transaction) {
    if (!transaction) return null;

    return {
      date: this.validateDate(transaction.date),
      time: this.validateTime(transaction.time),
      total: this.validateAmount(transaction.total),
      subtotal: this.validateAmount(transaction.subtotal),
      tax: this.validateAmount(transaction.tax),
      currency: this.validateCurrency(transaction.currency) || 'USD'
    };
  }

  /**
   * Process items data with validation
   */
  processItemsData(items) {
    if (!Array.isArray(items)) return [];

    return items
      .map(item => ({
        name: this.sanitizeString(item.name),
        quantity: this.validateQuantity(item.quantity),
        unit_price: this.validateAmount(item.unit_price),
        total_price: this.validateAmount(item.total_price)
      }))
      .filter(item => item.name); // Only keep items with names
  }

  /**
   * Assess overall data quality
   */
  assessDataQuality(data) {
    let score = 0;
    let maxScore = 0;

    // Merchant name (high importance)
    maxScore += 20;
    if (data.merchant?.name) score += 20;

    // Transaction total (high importance)
    maxScore += 25;
    if (data.transaction?.total && data.transaction.total > 0) score += 25;

    // Transaction date (medium importance)
    maxScore += 15;
    if (data.transaction?.date) score += 15;

    // Items (medium importance)
    maxScore += 20;
    if (data.items && data.items.length > 0) score += 20;

    // Tax information (low importance)
    maxScore += 10;
    if (data.transaction?.tax) score += 10;

    // Currency (low importance)
    maxScore += 10;
    if (data.transaction?.currency) score += 10;

    const qualityScore = maxScore > 0 ? (score / maxScore) : 0;

    return {
      score: Math.round(qualityScore * 100), // 0-100
      level: this.getQualityLevel(qualityScore),
      details: {
        has_merchant: !!data.merchant?.name,
        has_total: !!data.transaction?.total,
        has_date: !!data.transaction?.date,
        has_items: !!(data.items && data.items.length > 0),
        item_count: data.items ? data.items.length : 0
      }
    };
  }

  /**
   * Get quality level description
   */
  getQualityLevel(score) {
    if (score >= 0.8) return 'excellent';
    if (score >= 0.6) return 'good';
    if (score >= 0.4) return 'fair';
    if (score >= 0.2) return 'poor';
    return 'very_poor';
  }

  // Validation helper methods
  validateConfidence(confidence) {
    const conf = parseFloat(confidence);
    return (conf >= 0 && conf <= 1) ? conf : 0.5;
  }

  validateDate(dateStr) {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? null : dateStr;
  }

  validateTime(timeStr) {
    if (!timeStr) return null;
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return timeRegex.test(timeStr) ? timeStr : null;
  }

  validateAmount(amount) {
    const num = parseFloat(amount);
    return (isNaN(num) || num < 0) ? null : num;
  }

  validateQuantity(quantity) {
    const num = parseFloat(quantity);
    return (isNaN(num) || num <= 0) ? 1 : num;
  }

  validateCurrency(currency) {
    if (!currency || typeof currency !== 'string') return null;
    const cleaned = currency.toUpperCase().replace(/[^A-Z]/g, '');
    return cleaned.length === 3 ? cleaned : null;
  }

  sanitizeString(str) {
    if (!str || typeof str !== 'string') return null;
    return str.trim().replace(/\s+/g, ' ') || null;
  }

  sanitizePhoneNumber(phone) {
    if (!phone) return null;
    return phone.replace(/[^\d+\-\(\)\s]/g, '').trim() || null;
  }

  /**
   * Batch process multiple receipts
   */
  async processMultipleReceipts(filePaths, options = {}) {
    const results = [];
    const concurrency = options.concurrency || 3; // Process 3 at a time to avoid overwhelming the API
    
    console.log(`🔍 Starting batch OCR processing for ${filePaths.length} files`);

    // Process in batches
    for (let i = 0; i < filePaths.length; i += concurrency) {
      const batch = filePaths.slice(i, i + concurrency);
      
      const batchPromises = batch.map(async (filePath) => {
        try {
          const result = await this.processReceipt(filePath, options);
          return { success: true, filePath, data: result };
        } catch (error) {
          return { success: false, filePath, error: error.message };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Small delay between batches to be respectful to the API
      if (i + concurrency < filePaths.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    console.log(`✅ Batch processing completed: ${successful.length} successful, ${failed.length} failed`);

    return {
      successful,
      failed,
      summary: {
        total: filePaths.length,
        successful: successful.length,
        failed: failed.length,
        success_rate: Math.round((successful.length / filePaths.length) * 100)
      }
    };
  }

  /**
   * Get service health status
   */
  async getHealthStatus() {
    try {
      const llamaHealth = await this.llamaClient.healthCheck();
      
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        components: {
          llama_api: llamaHealth,
          processing_queue: {
            active_processes: this.processing.size,
            supported_formats: this.supportedFormats
          }
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }
}

module.exports = OCRService;