const JWTUtils = require('../utils/jwtUtils');
const User = require('../models/User');

/**
 * Authentication Middleware
 * Handles JWT token verification and user authentication
 */
class AuthMiddleware {

  /**
   * Main authentication middleware
   * Verifies JWT token and attaches user to request
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static async authenticate(req, res, next) {
    try {
      // Extract token from Authorization header
      const token = JWTUtils.extractTokenFromHeader(req.headers.authorization);

      if (!token) {
        return res.status(401).json({
          success: false,
          message: 'Access token is required',
          code: 'TOKEN_MISSING'
        });
      }

      // Verify the token
      const decoded = JWTUtils.verifyAccessToken(token);

      // Check if token is blacklisted (in production, check Redis/database)
      // For now, we'll skip this check

      // Attach user info to request
      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        name: decoded.name,
        role: decoded.role,
        isEmailVerified: decoded.isEmailVerified,
        iat: decoded.iat,
        exp: decoded.exp
      };

      // Attach full token for logout functionality
      req.token = token;

      next();

    } catch (error) {
      console.error('Authentication error:', error.message);

      // Handle specific JWT errors
      if (error.message.includes('expired')) {
        return res.status(401).json({
          success: false,
          message: 'Access token has expired',
          code: 'TOKEN_EXPIRED'
        });
      } else if (error.message.includes('invalid')) {
        return res.status(401).json({
          success: false,
          message: 'Invalid access token',
          code: 'TOKEN_INVALID'
        });
      } else {
        return res.status(401).json({
          success: false,
          message: 'Authentication failed',
          code: 'AUTH_FAILED',
          error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
      }
    }
  }

  /**
   * Optional authentication middleware
   * Attempts to verify token but doesn't fail if no token provided
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static async optionalAuth(req, res, next) {
    try {
      const token = JWTUtils.extractTokenFromHeader(req.headers.authorization);

      if (!token) {
        // No token provided, continue without user info
        req.user = null;
        return next();
      }

      // Try to verify the token
      const decoded = JWTUtils.verifyAccessToken(token);

      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        name: decoded.name,
        role: decoded.role,
        isEmailVerified: decoded.isEmailVerified,
        iat: decoded.iat,
        exp: decoded.exp
      };

      req.token = token;
      next();

    } catch (error) {
      // Token exists but is invalid, continue without user info
      req.user = null;
      next();
    }
  }

  /**
   * Require email verification middleware
   * Ensures user has verified their email address
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static requireEmailVerification(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    if (!req.user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Email verification required to access this resource',
        code: 'EMAIL_NOT_VERIFIED'
      });
    }

    next();
  }

  /**
   * Role-based authorization middleware
   * Checks if user has required role
   * @param {string|array} roles - Required role(s)
   * @returns {Function} - Express middleware function
   */
  static requireRole(roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
          code: 'AUTH_REQUIRED'
        });
      }

      const userRole = req.user.role || 'user';
      const requiredRoles = Array.isArray(roles) ? roles : [roles];

      if (!requiredRoles.includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. Required role(s): ${requiredRoles.join(', ')}`,
          code: 'INSUFFICIENT_ROLE'
        });
      }

      next();
    };
  }

  /**
   * Admin role requirement middleware
   * Shorthand for requireRole('admin')
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static requireAdmin(req, res, next) {
    return AuthMiddleware.requireRole('admin')(req, res, next);
  }

  /**
   * User ownership verification middleware
   * Ensures user can only access their own resources
   * @param {string} paramName - Name of route parameter containing user ID
   * @returns {Function} - Express middleware function
   */
  static requireOwnership(paramName = 'userId') {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
          code: 'AUTH_REQUIRED'
        });
      }

      const resourceUserId = req.params[paramName] || req.body[paramName];
      const currentUserId = req.user.userId;

      // Admin can access any resource
      if (req.user.role === 'admin') {
        return next();
      }

      // User can only access their own resources
      if (resourceUserId !== currentUserId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only access your own resources.',
          code: 'OWNERSHIP_REQUIRED'
        });
      }

      next();
    };
  }

  /**
   * Rate limiting bypass for authenticated users
   * Provides higher rate limits for authenticated users
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static async enrichWithAuth(req, res, next) {
    try {
      const token = JWTUtils.extractTokenFromHeader(req.headers.authorization);

      if (token) {
        const decoded = JWTUtils.verifyAccessToken(token);
        req.user = {
          userId: decoded.userId,
          email: decoded.email,
          name: decoded.name,
          role: decoded.role,
          isEmailVerified: decoded.isEmailVerified
        };
      }

      next();
    } catch (error) {
      // Authentication failed, continue without user info
      next();
    }
  }

  /**
   * Validate user still exists and is active
   * Checks database for user status (for high-security endpoints)
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static async validateUserStatus(req, res, next) {
    try {
      if (!req.user || !req.user.userId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
          code: 'AUTH_REQUIRED'
        });
      }

      // Check if user still exists and is active
      const user = await User.findById(req.user.userId);
      
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User no longer exists',
          code: 'USER_NOT_FOUND'
        });
      }

      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'User account has been deactivated',
          code: 'ACCOUNT_DEACTIVATED'
        });
      }

      // Update user info in request with latest data
      req.user.isEmailVerified = user.isEmailVerified;
      req.user.name = user.name;

      next();

    } catch (error) {
      console.error('User validation error:', error);
      res.status(500).json({
        success: false,
        message: 'Error validating user status',
        code: 'VALIDATION_ERROR'
      });
    }
  }

  /**
   * Token blacklist check middleware
   * Checks if token has been blacklisted (logout)
   * In production, this would check Redis or database
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  static async checkTokenBlacklist(req, res, next) {
    try {
      const token = req.token;

      if (!token) {
        return next();
      }

      // In production, check Redis/database for blacklisted tokens
      // For now, we'll skip blacklist checking

      // TODO: Implement actual blacklist check
      // const isBlacklisted = await checkTokenInBlacklist(token);
      // if (isBlacklisted) {
      //   return res.status(401).json({
      //     success: false,
      //     message: 'Token has been revoked',
      //     code: 'TOKEN_REVOKED'
      //   });
      // }

      next();

    } catch (error) {
      console.error('Blacklist check error:', error);
      next(); // Continue on error to avoid disrupting service
    }
  }
}

module.exports = AuthMiddleware; 