const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const dbConfig = require('./config/database');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Expense Tracker API is running!',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      api: '/api'
    }
  });
});

app.get('/health', async (req, res) => {
  try {
    const healthCheck = await dbConfig.getHealthCheck();
    res.json({ 
      status: 'OK',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      ...healthCheck
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'ERROR',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      error: error.message,
      database: {
        connected: false,
        error: 'Database health check failed'
      }
    });
  }
});

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/ocr', require('./routes/ocr'));
app.use('/api/receipts', require('./routes/receipts'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/analytics', require('./routes/analytics'));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  
  // Handle different types of errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      code: 'VALIDATION_ERROR',
      errors: err.errors || err.message,
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  if (err.name === 'UnauthorizedError' || err.message === 'Unauthorized') {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized access',
      code: 'UNAUTHORIZED',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  if (err.code === 'ENOENT') {
    return res.status(404).json({
      success: false,
      message: 'Resource not found',
      code: 'RESOURCE_NOT_FOUND',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  // Handle multer errors that might bubble up
  if (err.code && err.code.startsWith('LIMIT_')) {
    return res.status(400).json({
      success: false,
      message: 'File upload error',
      code: err.code,
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  // Default server error
  res.status(500).json({ 
    success: false,
    message: 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Start server
const startServer = async () => {
  try {
    // Connect to database
    await dbConfig.connect(process.env.MONGODB_URI);
    
    // Create database indexes for optimization
    if (process.env.NODE_ENV !== 'test') {
      await dbConfig.createIndexes();
    }
    
    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🔗 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`💻 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('💥 Failed to start server:', error.message);
    process.exit(1);
  }
};

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  startServer();
}

// Export app for testing
module.exports = app;
