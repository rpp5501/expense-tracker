const OCRService = require('../services/ocrService');
const fs = require('fs').promises;
const path = require('path');

class OCRController {
  static ocrService = new OCRService();

  /**
   * Process a single receipt image
   */
  static async processReceipt(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded',
          code: 'NO_FILE_UPLOADED'
        });
      }

      const options = {
        quick: req.body.extraction_type === 'quick',
        // Add any additional options from request body
        ...req.body.options
      };

      console.log(`🔍 Processing receipt: ${req.file.originalname}`);

      // Process the receipt
      const result = await OCRController.ocrService.processReceipt(req.file.path, options);

      // Clean up the uploaded file after successful processing
      try {
        await fs.unlink(req.file.path);
      } catch (cleanupError) {
        console.warn('Failed to clean up uploaded file:', cleanupError.message);
      }

      res.json({
        success: true,
        message: 'Receipt processed successfully',
        data: result
      });

    } catch (error) {
      next(error);
    }
  }

  /**
   * Process multiple receipt images
   */
  static async processMultipleReceipts(req, res, next) {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No files uploaded',
          code: 'NO_FILES_UPLOADED'
        });
      }

      const filePaths = req.files.map(file => file.path);
      const options = {
        quick: req.body.extraction_type === 'quick',
        concurrency: parseInt(req.body.concurrency) || 3,
        ...req.body.options
      };

      console.log(`🔍 Processing ${filePaths.length} receipts in batch`);

      // Process all receipts
      const results = await OCRController.ocrService.processMultipleReceipts(filePaths, options);

      // Clean up uploaded files
      const cleanupPromises = req.files.map(file => 
        fs.unlink(file.path).catch(error => 
          console.warn(`Failed to clean up file ${file.path}:`, error.message)
        )
      );
      await Promise.all(cleanupPromises);

      res.json({
        success: true,
        message: `Batch processing completed: ${results.summary.successful}/${results.summary.total} successful`,
        data: results
      });

    } catch (error) {
      next(error);
    }
  }

  /**
   * Get OCR service health status
   */
  static async getHealthStatus(req, res, next) {
    try {
      const health = await OCRController.ocrService.getHealthStatus();
      
      const statusCode = health.status === 'healthy' ? 200 : 503;
      
      res.status(statusCode).json({
        success: health.status === 'healthy',
        data: health
      });

    } catch (error) {
      next(error);
    }
  }

  /**
   * Get supported file formats and limits
   */
  static async getServiceInfo(req, res) {
    res.json({
      success: true,
      data: {
        service: 'OCR Receipt Processing',
        version: '1.0.0',
        supported_formats: ['.jpg', '.jpeg', '.png', '.pdf', '.webp'],
        max_file_size: '10MB',
        max_files_batch: 10,
        extraction_types: [
          {
            type: 'quick',
            description: 'Fast extraction of basic information (merchant, date, total)',
            typical_response_time: '2-5 seconds'
          },
          {
            type: 'full',
            description: 'Complete extraction including itemized data',
            typical_response_time: '5-15 seconds'
          }
        ],
        rate_limits: {
          free_tier: {
            requests_per_15_minutes: 20,
            description: 'Standard rate limit for free users'
          },
          premium_tier: {
            requests_per_15_minutes: 100,
            description: 'Higher rate limit for premium users'
          }
        }
      }
    });
  }

  /**
   * Test OCR with a sample receipt (development only)
   */
  static async testOCR(req, res, next) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({
        success: false,
        message: 'Test endpoint not available in production',
        code: 'ENDPOINT_DISABLED'
      });
    }

    try {
      // This is a mock test - in a real implementation, you might have a sample receipt image
      const mockResult = {
        merchant: {
          name: "Test Store",
          address: "123 Test St, Test City, TC 12345",
          phone: null
        },
        transaction: {
          date: new Date().toISOString().split('T')[0],
          time: "14:30",
          total: 25.67,
          subtotal: 23.97,
          tax: 1.70,
          currency: "USD"
        },
        items: [
          {
            name: "Test Item 1",
            quantity: 2,
            unit_price: 5.99,
            total_price: 11.98
          },
          {
            name: "Test Item 2", 
            quantity: 1,
            unit_price: 11.99,
            total_price: 11.99
          }
        ],
        extraction: {
          confidence: 0.95,
          model_used: "test-model",
          extracted_at: new Date().toISOString(),
          extraction_type: "test"
        },
        quality: {
          score: 95,
          level: "excellent",
          details: {
            has_merchant: true,
            has_total: true,
            has_date: true,
            has_items: true,
            item_count: 2
          }
        }
      };

      res.json({
        success: true,
        message: 'OCR test completed successfully',
        data: mockResult,
        note: 'This is test data for development purposes'
      });

    } catch (error) {
      next(error);
    }
  }

  /**
   * Validate receipt data format (utility endpoint)
   */
  static async validateReceiptData(req, res) {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({
        success: false,
        message: 'No data provided for validation',
        code: 'NO_DATA_PROVIDED'
      });
    }

    const validationResult = OCRController.validateReceiptStructure(data);

    res.json({
      success: validationResult.isValid,
      message: validationResult.isValid ? 'Data structure is valid' : 'Data structure validation failed',
      data: validationResult
    });
  }

  /**
   * Validate receipt data structure
   */
  static validateReceiptStructure(data) {
    const errors = [];
    const warnings = [];

    // Check required structure
    if (!data.merchant && !data.transaction) {
      errors.push('Either merchant or transaction data is required');
    }

    // Validate merchant data
    if (data.merchant) {
      if (data.merchant.name && typeof data.merchant.name !== 'string') {
        errors.push('merchant.name must be a string');
      }
    }

    // Validate transaction data
    if (data.transaction) {
      if (data.transaction.total && (typeof data.transaction.total !== 'number' || data.transaction.total < 0)) {
        errors.push('transaction.total must be a positive number');
      }
      
      if (data.transaction.date && !OCRController.isValidDate(data.transaction.date)) {
        warnings.push('transaction.date format may be invalid');
      }
    }

    // Validate items array
    if (data.items && !Array.isArray(data.items)) {
      errors.push('items must be an array');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      summary: {
        has_merchant: !!data.merchant,
        has_transaction: !!data.transaction,
        has_items: !!(data.items && data.items.length > 0),
        item_count: data.items ? data.items.length : 0
      }
    };
  }

  /**
   * Simple date validation helper
   */
  static isValidDate(dateString) {
    return !isNaN(Date.parse(dateString));
  }
}

module.exports = OCRController;