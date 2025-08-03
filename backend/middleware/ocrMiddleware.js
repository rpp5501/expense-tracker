const rateLimit = require('express-rate-limit');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

/**
 * Rate limiting specifically for OCR endpoints
 */
const createOCRRateLimit = (options = {}) => {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000, // 15 minutes
    max: options.max || 20, // Limit each IP to 20 OCR requests per windowMs
    message: {
      success: false,
      error: 'Too many OCR requests from this IP, please try again later.',
      code: 'OCR_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.ceil((options.windowMs || 15 * 60 * 1000) / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req, res) => {
      // Use express-rate-limit's built-in IP helper for IPv6 compatibility
      const ip = rateLimit.ipKeyGenerator(req, res);
      // Use IP + user ID if authenticated for more precise limiting
      return req.user ? `${ip}-${req.user.id}` : ip;
    },
    handler: (req, res) => {
      console.warn(`🚨 OCR Rate limit exceeded for IP: ${req.ip}, User: ${req.user?.id || 'anonymous'}`);
      
      res.status(429).json({
        success: false,
        message: 'Too many OCR requests. Please try again later.',
        code: 'OCR_RATE_LIMIT_EXCEEDED',
        details: {
          limit: options.max || 20,
          windowMs: options.windowMs || 15 * 60 * 1000,
          retryAfter: Math.ceil((options.windowMs || 15 * 60 * 1000) / 1000)
        }
      });
    }
  });
};

/**
 * Premium rate limiting for authenticated users (higher limits)
 */
const premiumOCRRateLimit = createOCRRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // Premium users get 100 requests per 15 minutes
});

/**
 * Standard rate limiting for free tier
 */
const standardOCRRateLimit = createOCRRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20 // Free tier gets 20 requests per 15 minutes
});

/**
 * Smart rate limiting that adjusts based on user tier
 */
const smartOCRRateLimit = (req, res, next) => {
  const userTier = req.user?.tier || 'free';
  
  if (userTier === 'premium' || userTier === 'enterprise') {
    return premiumOCRRateLimit(req, res, next);
  } else {
    return standardOCRRateLimit(req, res, next);
  }
};

/**
 * OCR request validation middleware
 */
const validateOCRRequest = (req, res, next) => {
  const startTime = Date.now();
  req.ocrMetrics = { startTime };

  // Check if file is present
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'No file uploaded',
      code: 'NO_FILE_UPLOADED',
      details: {
        required: 'A receipt image file is required',
        supported_formats: ['.jpg', '.jpeg', '.png', '.pdf', '.webp'],
        max_file_size: '10MB'
      }
    });
  }

  // Validate file type
  const allowedMimes = [
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/webp',
    'application/pdf'
  ];

  if (!allowedMimes.includes(req.file.mimetype)) {
    return res.status(400).json({
      success: false,
      message: 'Unsupported file type',
      code: 'UNSUPPORTED_FILE_TYPE',
      details: {
        received: req.file.mimetype,
        supported: allowedMimes
      }
    });
  }

  // Validate file size (additional check beyond multer)
  const maxSize = 10 * 1024 * 1024; // 10MB
  if (req.file.size > maxSize) {
    return res.status(400).json({
      success: false,
      message: 'File too large',
      code: 'FILE_TOO_LARGE',
      details: {
        received_size: req.file.size,
        max_size: maxSize,
        received_mb: Math.round(req.file.size / 1024 / 1024 * 100) / 100,
        max_mb: Math.round(maxSize / 1024 / 1024)
      }
    });
  }

  // Validate extraction options
  if (req.body.extraction_type && !['quick', 'full'].includes(req.body.extraction_type)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid extraction type',
      code: 'INVALID_EXTRACTION_TYPE',
      details: {
        received: req.body.extraction_type,
        allowed: ['quick', 'full']
      }
    });
  }

  console.log(`🔍 OCR Request validation passed for file: ${req.file.originalname} (${Math.round(req.file.size / 1024)}KB)`);
  next();
};

/**
 * OCR error handling middleware
 */
const handleOCRErrors = (error, req, res, next) => {
  const endTime = Date.now();
  const processingTime = req.ocrMetrics ? endTime - req.ocrMetrics.startTime : 0;

  console.error(`❌ OCR Error after ${processingTime}ms:`, error.message);
  
  // Clean up uploaded file if it exists and there was an error
  if (req.file && req.file.path) {
    fs.unlink(req.file.path, (unlinkError) => {
      if (unlinkError) {
        console.error('Failed to clean up uploaded file:', unlinkError);
      }
    });
  }

  // Handle specific OCR-related errors
  if (error.message.includes('LLAMA_API_KEY')) {
    return res.status(500).json({
      success: false,
      message: 'OCR service configuration error',
      code: 'OCR_CONFIG_ERROR',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }

  if (error.message.includes('rate limit')) {
    return res.status(429).json({
      success: false,
      message: 'OCR API rate limit exceeded',
      code: 'OCR_API_RATE_LIMIT',
      details: {
        message: 'The OCR service is currently experiencing high demand. Please try again in a few minutes.'
      }
    });
  }

  if (error.message.includes('timeout') || error.message.includes('ECONNRESET')) {
    return res.status(503).json({
      success: false,
      message: 'OCR service temporarily unavailable',
      code: 'OCR_SERVICE_TIMEOUT',
      details: {
        message: 'The OCR processing took too long. Please try again with a smaller or clearer image.'
      }
    });
  }

  if (error.message.includes('File validation failed')) {
    return res.status(400).json({
      success: false,
      message: 'File validation error',
      code: 'FILE_VALIDATION_ERROR',
      details: error.message
    });
  }

  if (error.message.includes('No JSON found') || error.message.includes('Failed to parse')) {
    return res.status(422).json({
      success: false,
      message: 'OCR processing failed',
      code: 'OCR_PARSING_ERROR',
      details: {
        message: 'Unable to extract readable data from the image. Please ensure the receipt is clear and well-lit.'
      }
    });
  }

  // Default OCR error
  res.status(500).json({
    success: false,
    message: 'OCR processing failed',
    code: 'OCR_PROCESSING_ERROR',
    details: process.env.NODE_ENV === 'development' ? error.message : {
      message: 'An error occurred while processing your receipt. Please try again.'
    },
    processing_time_ms: processingTime
  });
};

/**
 * OCR request logging middleware
 */
const logOCRRequest = (req, res, next) => {
  const startTime = Date.now();
  const originalSend = res.send;

  // Override res.send to log response
  res.send = function(data) {
    const endTime = Date.now();
    const processingTime = endTime - startTime;
    
    const logData = {
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      user_id: req.user?.id || 'anonymous',
      file: req.file ? {
        name: req.file.originalname,
        size: req.file.size,
        type: req.file.mimetype
      } : null,
      extraction_type: req.body?.extraction_type || 'full',
      processing_time_ms: processingTime,
      status_code: res.statusCode,
      success: res.statusCode < 400
    };

    // Log based on status
    if (res.statusCode >= 400) {
      console.warn('🔍 OCR Request Failed:', logData);
    } else {
      console.log('🔍 OCR Request Completed:', logData);
    }

    // Call original send
    originalSend.call(this, data);
  };

  next();
};

/**
 * OCR response enhancement middleware
 */
const enhanceOCRResponse = (req, res, next) => {
  const originalJson = res.json;

  res.json = function(data) {
    // Add request metadata to successful responses
    if (res.statusCode < 400 && data.success !== false) {
      data.request_metadata = {
        processed_at: new Date().toISOString(),
        processing_time_ms: req.ocrMetrics ? Date.now() - req.ocrMetrics.startTime : undefined,
        user_id: req.user?.id,
        extraction_type: req.body?.extraction_type || 'full'
      };
    }

    originalJson.call(this, data);
  };

  next();
};

/**
 * Multer configuration for OCR file uploads
 */
const createOCRUploadMiddleware = () => {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadPath = path.join(__dirname, '..', 'uploads', 'receipts');
      
      // Ensure directory exists
      fs.mkdirSync(uploadPath, { recursive: true });
      cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
      // Create unique filename with timestamp
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(file.originalname);
      cb(null, `receipt-${uniqueSuffix}${ext}`);
    }
  });

  return multer({
    storage,
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
      files: 1 // Only one file at a time
    },
    fileFilter: (req, file, cb) => {
      const allowedMimes = [
        'image/jpeg',
        'image/jpg',
        'image/png', 
        'image/webp',
        'application/pdf'
      ];

      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(`Unsupported file type: ${file.mimetype}`), false);
      }
    }
  }).single('receipt'); // Expect field name 'receipt'
};

module.exports = {
  smartOCRRateLimit,
  standardOCRRateLimit,
  premiumOCRRateLimit,
  validateOCRRequest,
  handleOCRErrors,
  logOCRRequest,
  enhanceOCRResponse,
  createOCRUploadMiddleware
};