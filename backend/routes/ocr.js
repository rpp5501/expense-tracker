const express = require('express');
const router = express.Router();

// Import middleware and controllers
const OCRController = require('../controllers/ocrController');
const { 
  smartOCRRateLimit,
  validateOCRRequest,
  handleOCRErrors,
  logOCRRequest,
  enhanceOCRResponse,
  createOCRUploadMiddleware
} = require('../middleware/ocrMiddleware');
const AuthMiddleware = require('../middleware/auth');

// Create upload middleware
const uploadSingle = createOCRUploadMiddleware();

// Apply OCR-specific middleware to all routes
router.use(logOCRRequest);
router.use(enhanceOCRResponse);

/**
 * @route   GET /api/ocr/health
 * @desc    Check OCR service health
 * @access  Public
 */
router.get('/health', OCRController.getHealthStatus);

/**
 * @route   GET /api/ocr/info
 * @desc    Get OCR service information and capabilities
 * @access  Public
 */
router.get('/info', OCRController.getServiceInfo);

/**
 * @route   POST /api/ocr/process
 * @desc    Process a single receipt image
 * @access  Private (requires authentication)
 */
router.post('/process',
  AuthMiddleware.authenticate, // Require authentication
  smartOCRRateLimit, // Apply smart rate limiting
  uploadSingle, // Handle file upload
  validateOCRRequest, // Validate the request
  OCRController.processReceipt,
  handleOCRErrors // Handle OCR-specific errors
);

/**
 * @route   POST /api/ocr/process/batch
 * @desc    Process multiple receipt images in batch
 * @access  Private (requires authentication)
 */
router.post('/process/batch',
  AuthMiddleware.authenticate, // Require authentication
  smartOCRRateLimit, // Apply smart rate limiting
  // Note: For batch processing, we'll use multer.array() instead of single
  (req, res, next) => {
    const multer = require('multer');
    const path = require('path');
    const fs = require('fs');
    
    const storage = multer.diskStorage({
      destination: (req, file, cb) => {
        const uploadPath = path.join(__dirname, '..', 'uploads', 'receipts');
        fs.mkdirSync(uploadPath, { recursive: true });
        cb(null, uploadPath);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, `receipt-batch-${uniqueSuffix}${ext}`);
      }
    });

    const upload = multer({
      storage,
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB per file
        files: 10 // Maximum 10 files in batch
      },
      fileFilter: (req, file, cb) => {
        const allowedMimes = [
          'image/jpeg', 'image/jpg', 'image/png', 
          'image/webp', 'application/pdf'
        ];
        
        if (allowedMimes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error(`Unsupported file type: ${file.mimetype}`), false);
        }
      }
    }).array('receipts', 10); // Expect field name 'receipts', max 10 files

    upload(req, res, next);
  },
  // Custom validation for batch requests
  (req, res, next) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded',
        code: 'NO_FILES_UPLOADED',
        details: {
          expected_field: 'receipts',
          max_files: 10,
          supported_formats: ['.jpg', '.jpeg', '.png', '.pdf', '.webp']
        }
      });
    }

    if (req.files.length > 10) {
      return res.status(400).json({
        success: false,
        message: 'Too many files',
        code: 'TOO_MANY_FILES',
        details: {
          received: req.files.length,
          max_allowed: 10
        }
      });
    }

    console.log(`🔍 Batch OCR request with ${req.files.length} files`);
    next();
  },
  OCRController.processMultipleReceipts,
  handleOCRErrors
);

/**
 * @route   POST /api/ocr/validate
 * @desc    Validate receipt data structure
 * @access  Private (requires authentication)
 */
router.post('/validate',
  AuthMiddleware.authenticate,
  (req, res, next) => {
    // Simple rate limiting for validation endpoint
    const rateLimit = require('express-rate-limit');
    const validationRateLimit = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // Higher limit for validation endpoint
      message: {
        success: false,
        error: 'Too many validation requests',
        code: 'VALIDATION_RATE_LIMIT'
      }
    });
    validationRateLimit(req, res, next);
  },
  OCRController.validateReceiptData
);

/**
 * @route   POST /api/ocr/test
 * @desc    Test OCR functionality (development only)
 * @access  Private (requires authentication)
 */
if (process.env.NODE_ENV !== 'production') {
  router.post('/test',
    AuthMiddleware.authenticate,
    OCRController.testOCR
  );
}

/**
 * @route   GET /api/ocr/status
 * @desc    Get current OCR processing status and statistics
 * @access  Private (requires authentication)
 */
router.get('/status',
  AuthMiddleware.authenticate,
  async (req, res) => {
    try {
      // This could be expanded to include real statistics from a database
      const status = {
        service: 'OCR Receipt Processing',
        status: 'operational',
        timestamp: new Date().toISOString(),
        user_stats: {
          user_id: req.user.id,
          // These would come from a real database in production
          total_receipts_processed: 0,
          receipts_this_month: 0,
          remaining_quota: req.user.tier === 'premium' ? 100 : 20
        },
        service_stats: {
          uptime: process.uptime(),
          memory_usage: process.memoryUsage(),
          node_version: process.version
        }
      };

      res.json({
        success: true,
        data: status
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to get status',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

// Error handler for any unhandled route errors
router.use((error, req, res, next) => {
  console.error('OCR Route Error:', error);
  
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'File too large',
      code: 'FILE_TOO_LARGE',
      details: {
        max_size: '10MB'
      }
    });
  }

  if (error.code === 'LIMIT_FILE_COUNT') {
    return res.status(400).json({
      success: false,
      message: 'Too many files',
      code: 'TOO_MANY_FILES',
      details: {
        max_files: 10
      }
    });
  }

  if (error.message && error.message.includes('Unsupported file type')) {
    return res.status(400).json({
      success: false,
      message: 'Unsupported file type',
      code: 'UNSUPPORTED_FILE_TYPE',
      details: {
        supported_formats: ['.jpg', '.jpeg', '.png', '.pdf', '.webp']
      }
    });
  }

  // Pass to general error handler
  next(error);
});

module.exports = router;