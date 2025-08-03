const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const AuthMiddleware = require('../middleware/auth');
const rateLimitMiddleware = require('../middleware/rateLimit');

/**
 * Authentication Routes
 * All routes are prefixed with /api/auth
 */

// Public routes (no authentication required)

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', rateLimitMiddleware.register, AuthController.register);

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user and return token
 * @access  Public
 */
router.post('/login', rateLimitMiddleware.login, AuthController.login);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token using refresh token
 * @access  Public
 */
router.post('/refresh', rateLimitMiddleware.refresh, AuthController.refreshToken);

/**
 * @route   GET /api/auth/verify-email/:token
 * @desc    Verify user email address
 * @access  Public
 */
router.get('/verify-email/:token', AuthController.verifyEmail);

// Protected routes (authentication required)

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (blacklist token)
 * @access  Private
 */
router.post('/logout', AuthMiddleware.authenticate, AuthController.logout);

/**
 * @route   GET /api/auth/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', AuthMiddleware.authenticate, AuthController.getProfile);

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', AuthMiddleware.authenticate, AuthController.updateProfile);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.post('/change-password', 
  AuthMiddleware.authenticate, 
  rateLimitMiddleware.changePassword, 
  AuthController.changePassword
);

/**
 * @route   POST /api/auth/resend-verification
 * @desc    Resend email verification token
 * @access  Private
 */
router.post('/resend-verification', 
  AuthMiddleware.authenticate, 
  rateLimitMiddleware.resendVerification, 
  AuthController.resendEmailVerification
);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user info (alias for profile)
 * @access  Private
 */
router.get('/me', AuthMiddleware.authenticate, AuthController.getProfile);

/**
 * @route   GET /api/auth/verify-token
 * @desc    Verify if current token is valid
 * @access  Private
 */
router.get('/verify-token', AuthMiddleware.authenticate, (req, res) => {
  res.json({
    success: true,
    message: 'Token is valid',
    data: {
      userId: req.user.userId,
      email: req.user.email,
      tokenExpiry: new Date(req.user.exp * 1000)
    }
  });
});

module.exports = router; 