const fs = require('fs');
const path = require('path');
const { receiptsDir } = require('../config/multer');

/**
 * Upload receipt file
 */
const uploadReceipt = async (req, res) => {
  try {
    const file = req.file;
    const userId = req.user.userId; // From auth middleware

    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
        code: 'NO_FILE'
      });
    }

    // File information to return
    const fileInfo = {
      id: file.filename, // Use generated filename as ID
      originalName: file.originalname,
      filename: file.filename,
      size: file.size,
      mimetype: file.mimetype,
      uploadDate: new Date().toISOString(),
      userId: userId,
      path: `/api/upload/receipt/${file.filename}`,
      validation: req.fileValidation
    };

    // Log successful upload
    console.log(`Receipt uploaded successfully: ${file.filename} by user ${userId}`);

    res.status(200).json({
      success: true,
      message: 'Receipt uploaded successfully',
      file: fileInfo
    });

  } catch (error) {
    console.error('Upload error:', error);
    
    // Clean up file if it was uploaded but processing failed
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (cleanupError) {
        console.error('Error cleaning up file:', cleanupError);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Internal server error during upload',
      code: 'UPLOAD_PROCESSING_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Get/serve a receipt file
 */
const getReceipt = async (req, res) => {
  try {
    const { filename } = req.params;
    const userId = req.user.userId;

    // Validate filename to prevent path traversal
    if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename',
        code: 'INVALID_FILENAME'
      });
    }

    const filePath = path.join(receiptsDir, filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found',
        code: 'FILE_NOT_FOUND'
      });
    }

    // Security: In a production app, you'd want to verify the user owns this file
    // For now, we'll serve any existing file to authenticated users
    
    // Get file stats
    const stats = fs.statSync(filePath);
    const extension = path.extname(filename).toLowerCase();

    // Set appropriate content type
    let contentType = 'application/octet-stream';
    switch (extension) {
      case '.jpg':
      case '.jpeg':
        contentType = 'image/jpeg';
        break;
      case '.png':
        contentType = 'image/png';
        break;
      case '.gif':
        contentType = 'image/gif';
        break;
      case '.pdf':
        contentType = 'application/pdf';
        break;
    }

    // Set headers
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

    // Stream the file
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);

  } catch (error) {
    console.error('Error serving receipt:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving receipt',
      code: 'RETRIEVAL_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Delete a receipt file
 */
const deleteReceipt = async (req, res) => {
  try {
    const { filename } = req.params;
    const userId = req.user.userId;

    // Validate filename
    if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename',
        code: 'INVALID_FILENAME'
      });
    }

    const filePath = path.join(receiptsDir, filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found',
        code: 'FILE_NOT_FOUND'
      });
    }

    // Delete the file
    fs.unlinkSync(filePath);

    console.log(`Receipt deleted: ${filename} by user ${userId}`);

    res.status(200).json({
      success: true,
      message: 'Receipt deleted successfully',
      filename: filename
    });

  } catch (error) {
    console.error('Error deleting receipt:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting receipt',
      code: 'DELETION_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

/**
 * Get list of user's receipts
 */
const getUserReceipts = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Read receipts directory
    const files = fs.readdirSync(receiptsDir);
    
    // Get file information for each receipt
    const receipts = files.map(filename => {
      const filePath = path.join(receiptsDir, filename);
      const stats = fs.statSync(filePath);
      
      return {
        filename: filename,
        size: stats.size,
        uploadDate: stats.birthtime.toISOString(),
        modifiedDate: stats.mtime.toISOString(),
        path: `/api/upload/receipt/${filename}`,
        extension: path.extname(filename).toLowerCase()
      };
    });

    // Sort by upload date (newest first)
    receipts.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));

    res.status(200).json({
      success: true,
      message: 'Receipts retrieved successfully',
      count: receipts.length,
      receipts: receipts
    });

  } catch (error) {
    console.error('Error listing receipts:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving receipts list',
      code: 'LISTING_ERROR',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

module.exports = {
  uploadReceipt,
  getReceipt,
  deleteReceipt,
  getUserReceipts
};