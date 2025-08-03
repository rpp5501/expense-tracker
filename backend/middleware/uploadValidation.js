const path = require('path');

/**
 * Middleware to validate uploaded files before processing
 */
const validateUpload = (req, res, next) => {
  try {
    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded. Please select a receipt image or PDF.',
        code: 'NO_FILE_UPLOADED'
      });
    }

    const file = req.file;
    
    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (file.size > maxSize) {
      return res.status(400).json({
        success: false,
        message: 'File size too large. Maximum size allowed is 10MB.',
        code: 'FILE_TOO_LARGE',
        fileSize: file.size,
        maxSize: maxSize
      });
    }

    // Validate file type
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'application/pdf'
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file type. Only JPG, PNG, GIF, and PDF files are allowed.',
        code: 'INVALID_FILE_TYPE',
        receivedType: file.mimetype,
        allowedTypes: allowedMimeTypes
      });
    }

    // Validate file extension
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.pdf'];
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    if (!allowedExtensions.includes(fileExtension)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file extension. Only .jpg, .jpeg, .png, .gif, and .pdf files are allowed.',
        code: 'INVALID_FILE_EXTENSION',
        receivedExtension: fileExtension,
        allowedExtensions: allowedExtensions
      });
    }

    // Check for potentially malicious filenames
    const filename = file.originalname;
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename. Filename cannot contain path traversal characters.',
        code: 'INVALID_FILENAME'
      });
    }

    // Add validation metadata to request
    req.fileValidation = {
      isValid: true,
      fileSize: file.size,
      fileType: file.mimetype,
      fileExtension: fileExtension,
      sanitizedFilename: file.filename
    };

    next();
  } catch (error) {
    console.error('File validation error:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred during file validation.',
      code: 'VALIDATION_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Middleware to handle multer errors
 */
const handleMulterErrors = (error, req, res, next) => {
  if (error) {
    console.error('Multer error:', error);

    // Handle specific multer errors
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File size too large. Maximum size allowed is 10MB.',
        code: 'FILE_TOO_LARGE'
      });
    }

    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Too many files. Only one file can be uploaded at a time.',
        code: 'TOO_MANY_FILES'
      });
    }

    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        success: false,
        message: 'Unexpected file field. Please use the correct field name.',
        code: 'UNEXPECTED_FIELD'
      });
    }

    // Handle custom file filter errors
    if (error.message.includes('Invalid file type')) {
      return res.status(400).json({
        success: false,
        message: error.message,
        code: 'INVALID_FILE_TYPE'
      });
    }

    // Generic multer error
    return res.status(400).json({
      success: false,
      message: 'File upload error occurred.',
      code: 'UPLOAD_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }

  next();
};

module.exports = {
  validateUpload,
  handleMulterErrors
};