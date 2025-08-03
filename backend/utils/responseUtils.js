/**
 * Utility functions for standardized API responses
 */

/**
 * Send success response
 * @param {Object} res - Express response object
 * @param {Object} data - Response data
 * @param {string} message - Success message
 * @param {number} statusCode - HTTP status code (default: 200)
 */
const sendSuccess = (res, data = null, message = 'Success', statusCode = 200) => {
  const response = {
    success: true,
    message: message,
    timestamp: new Date().toISOString()
  };

  if (data !== null) {
    response.data = data;
  }

  return res.status(statusCode).json(response);
};

/**
 * Send error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code (default: 400)
 * @param {string} code - Error code
 * @param {Object} errors - Additional error details
 */
const sendError = (res, message = 'An error occurred', statusCode = 400, code = null, errors = null) => {
  const response = {
    success: false,
    message: message,
    timestamp: new Date().toISOString()
  };

  if (code) {
    response.code = code;
  }

  if (errors) {
    response.errors = errors;
  }

  if (process.env.NODE_ENV === 'development' && errors) {
    response.debug = errors;
  }

  return res.status(statusCode).json(response);
};

/**
 * Send validation error response
 * @param {Object} res - Express response object
 * @param {Object} validationErrors - Validation error details
 * @param {string} message - Error message
 */
const sendValidationError = (res, validationErrors, message = 'Validation failed') => {
  return sendError(res, message, 400, 'VALIDATION_ERROR', validationErrors);
};

/**
 * Send unauthorized error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
const sendUnauthorized = (res, message = 'Unauthorized access') => {
  return sendError(res, message, 401, 'UNAUTHORIZED');
};

/**
 * Send forbidden error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
const sendForbidden = (res, message = 'Access forbidden') => {
  return sendError(res, message, 403, 'FORBIDDEN');
};

/**
 * Send not found error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
const sendNotFound = (res, message = 'Resource not found') => {
  return sendError(res, message, 404, 'NOT_FOUND');
};

/**
 * Send internal server error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 * @param {Error} error - Error object (for development)
 */
const sendServerError = (res, message = 'Internal server error', error = null) => {
  const errorDetails = process.env.NODE_ENV === 'development' && error ? {
    message: error.message,
    stack: error.stack
  } : null;

  return sendError(res, message, 500, 'INTERNAL_SERVER_ERROR', errorDetails);
};

/**
 * Send upload success response
 * @param {Object} res - Express response object
 * @param {Object} fileInfo - File information
 * @param {string} message - Success message
 */
const sendUploadSuccess = (res, fileInfo, message = 'File uploaded successfully') => {
  return sendSuccess(res, { file: fileInfo }, message, 201);
};

/**
 * Send upload error response
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 * @param {string} code - Error code
 */
const sendUploadError = (res, message = 'Upload failed', code = 'UPLOAD_ERROR') => {
  return sendError(res, message, 400, code);
};

module.exports = {
  sendSuccess,
  sendError,
  sendValidationError,
  sendUnauthorized,
  sendForbidden,
  sendNotFound,
  sendServerError,
  sendUploadSuccess,
  sendUploadError
};