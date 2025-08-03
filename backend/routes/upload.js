const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');
const { upload } = require('../config/multer');
const { validateUpload, handleMulterErrors } = require('../middleware/uploadValidation');
const auth = require('../middleware/auth');

/**
 * POST /api/upload/receipt
 * Upload a receipt image or PDF
 * Requires authentication
 */
router.post('/receipt', 
  auth, // Authenticate user first
  upload.single('receipt'), // Handle file upload (field name: 'receipt')
  handleMulterErrors, // Handle multer-specific errors
  validateUpload, // Validate the uploaded file
  uploadController.uploadReceipt // Process the upload
);

/**
 * GET /api/upload/receipt/:filename
 * Serve uploaded receipt files
 * Requires authentication
 */
router.get('/receipt/:filename', 
  auth,
  uploadController.getReceipt
);

/**
 * DELETE /api/upload/receipt/:filename
 * Delete an uploaded receipt file
 * Requires authentication
 */
router.delete('/receipt/:filename',
  auth,
  uploadController.deleteReceipt
);

/**
 * GET /api/upload/receipts
 * Get list of user's uploaded receipts
 * Requires authentication
 */
router.get('/receipts',
  auth,
  uploadController.getUserReceipts
);

module.exports = router;