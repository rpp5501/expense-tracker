const jwt = require('jsonwebtoken');
const crypto = require('crypto');

/**
 * JWT Token management utilities
 */
class JWTUtils {

  /**
   * Get JWT secret from environment or generate one
   * @returns {string} - JWT secret
   */
  static getJWTSecret() {
    return process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
  }

  /**
   * Get JWT refresh secret from environment or generate one
   * @returns {string} - JWT refresh secret
   */
  static getJWTRefreshSecret() {
    return process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-this-in-production';
  }

  /**
   * Generate access token
   * @param {Object} payload - User data to include in token
   * @param {Object} options - Token options
   * @returns {string} - JWT access token
   */
  static generateAccessToken(payload, options = {}) {
    const defaultOptions = {
      expiresIn: process.env.JWT_EXPIRES_IN || '15m', // Short-lived access token
      issuer: process.env.JWT_ISSUER || 'expense-tracker-api',
      audience: process.env.JWT_AUDIENCE || 'expense-tracker-users'
    };

    const tokenOptions = { ...defaultOptions, ...options };

    // Ensure sensitive data is not included
    const sanitizedPayload = {
      userId: payload.userId || payload._id,
      email: payload.email,
      name: payload.name,
      role: payload.role || 'user',
      isEmailVerified: payload.isEmailVerified,
      iat: Math.floor(Date.now() / 1000), // Issued at
      tokenType: 'access'
    };

    try {
      return jwt.sign(sanitizedPayload, this.getJWTSecret(), tokenOptions);
    } catch (error) {
      throw new Error('Error generating access token: ' + error.message);
    }
  }

  /**
   * Generate refresh token
   * @param {Object} payload - User data to include in token
   * @param {Object} options - Token options
   * @returns {string} - JWT refresh token
   */
  static generateRefreshToken(payload, options = {}) {
    const defaultOptions = {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d', // Long-lived refresh token
      issuer: process.env.JWT_ISSUER || 'expense-tracker-api',
      audience: process.env.JWT_AUDIENCE || 'expense-tracker-users'
    };

    const tokenOptions = { ...defaultOptions, ...options };

    // Minimal payload for refresh token
    const sanitizedPayload = {
      userId: payload.userId || payload._id,
      email: payload.email,
      iat: Math.floor(Date.now() / 1000),
      tokenType: 'refresh',
      jti: crypto.randomUUID() // Unique token ID for revocation
    };

    try {
      return jwt.sign(sanitizedPayload, this.getJWTRefreshSecret(), tokenOptions);
    } catch (error) {
      throw new Error('Error generating refresh token: ' + error.message);
    }
  }

  /**
   * Generate both access and refresh tokens
   * @param {Object} user - User object
   * @returns {Object} - Object containing both tokens
   */
  static generateTokens(user) {
    const payload = {
      userId: user._id || user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isEmailVerified: user.isEmailVerified
    };

    return {
      accessToken: this.generateAccessToken(payload),
      refreshToken: this.generateRefreshToken(payload),
      tokenType: 'Bearer',
      expiresIn: process.env.JWT_EXPIRES_IN || '15m'
    };
  }

  /**
   * Verify access token
   * @param {string} token - JWT token to verify
   * @param {Object} options - Verification options
   * @returns {Object} - Decoded token payload
   */
  static verifyAccessToken(token, options = {}) {
    const defaultOptions = {
      issuer: process.env.JWT_ISSUER || 'expense-tracker-api',
      audience: process.env.JWT_AUDIENCE || 'expense-tracker-users'
    };

    const verifyOptions = { ...defaultOptions, ...options };

    try {
      const decoded = jwt.verify(token, this.getJWTSecret(), verifyOptions);
      
      // Ensure it's an access token
      if (decoded.tokenType !== 'access') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Access token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid access token');
      } else if (error.name === 'NotBeforeError') {
        throw new Error('Access token not active yet');
      } else {
        throw new Error('Error verifying access token: ' + error.message);
      }
    }
  }

  /**
   * Verify refresh token
   * @param {string} token - JWT refresh token to verify
   * @param {Object} options - Verification options
   * @returns {Object} - Decoded token payload
   */
  static verifyRefreshToken(token, options = {}) {
    const defaultOptions = {
      issuer: process.env.JWT_ISSUER || 'expense-tracker-api',
      audience: process.env.JWT_AUDIENCE || 'expense-tracker-users'
    };

    const verifyOptions = { ...defaultOptions, ...options };

    try {
      const decoded = jwt.verify(token, this.getJWTRefreshSecret(), verifyOptions);
      
      // Ensure it's a refresh token
      if (decoded.tokenType !== 'refresh') {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Refresh token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid refresh token');
      } else if (error.name === 'NotBeforeError') {
        throw new Error('Refresh token not active yet');
      } else {
        throw new Error('Error verifying refresh token: ' + error.message);
      }
    }
  }

  /**
   * Decode token without verification (for inspection)
   * @param {string} token - JWT token to decode
   * @returns {Object} - Decoded token
   */
  static decodeToken(token) {
    try {
      return jwt.decode(token, { complete: true });
    } catch (error) {
      throw new Error('Error decoding token: ' + error.message);
    }
  }

  /**
   * Extract token from Authorization header
   * @param {string} authHeader - Authorization header value
   * @returns {string|null} - Extracted token or null
   */
  static extractTokenFromHeader(authHeader) {
    if (!authHeader) return null;

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }

    return parts[1];
  }

  /**
   * Check if token is expired
   * @param {string} token - JWT token to check
   * @returns {boolean} - Whether token is expired
   */
  static isTokenExpired(token) {
    try {
      const decoded = this.decodeToken(token);
      const currentTime = Math.floor(Date.now() / 1000);
      return decoded.payload.exp < currentTime;
    } catch (error) {
      return true; // Consider invalid tokens as expired
    }
  }

  /**
   * Get token expiration time
   * @param {string} token - JWT token
   * @returns {Date|null} - Expiration date or null
   */
  static getTokenExpiration(token) {
    try {
      const decoded = this.decodeToken(token);
      return new Date(decoded.payload.exp * 1000);
    } catch (error) {
      return null;
    }
  }

  /**
   * Generate email verification token
   * @param {Object} user - User object
   * @returns {string} - Email verification token
   */
  static generateEmailVerificationToken(user) {
    const payload = {
      userId: user._id || user.id,
      email: user.email,
      purpose: 'email-verification',
      iat: Math.floor(Date.now() / 1000)
    };

    const options = {
      expiresIn: process.env.EMAIL_VERIFICATION_EXPIRES_IN || '24h',
      issuer: process.env.JWT_ISSUER || 'expense-tracker-api',
      audience: process.env.JWT_AUDIENCE || 'expense-tracker-users'
    };

    try {
      return jwt.sign(payload, this.getJWTSecret(), options);
    } catch (error) {
      throw new Error('Error generating email verification token: ' + error.message);
    }
  }

  /**
   * Verify email verification token
   * @param {string} token - Email verification token
   * @returns {Object} - Decoded token payload
   */
  static verifyEmailVerificationToken(token) {
    try {
      const decoded = jwt.verify(token, this.getJWTSecret());
      
      if (decoded.purpose !== 'email-verification') {
        throw new Error('Invalid token purpose');
      }

      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Email verification token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid email verification token');
      } else {
        throw new Error('Error verifying email verification token: ' + error.message);
      }
    }
  }

  /**
   * Create token blacklist entry (for logout functionality)
   * This would typically store the token ID in a blacklist database/cache
   * @param {string} token - Token to blacklist
   * @returns {Object} - Blacklist entry information
   */
  static createBlacklistEntry(token) {
    const decoded = this.decodeToken(token);
    
    return {
      jti: decoded.payload.jti || decoded.payload.iat.toString(),
      userId: decoded.payload.userId,
      expiry: new Date(decoded.payload.exp * 1000),
      blacklistedAt: new Date()
    };
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refreshToken - Valid refresh token
   * @param {Object} currentUser - Current user data from database
   * @returns {Object} - New tokens
   */
  static refreshAccessToken(refreshToken, currentUser) {
    try {
      // Verify refresh token
      const decoded = this.verifyRefreshToken(refreshToken);
      
      // Ensure the refresh token belongs to the current user
      if (decoded.userId !== currentUser._id.toString()) {
        throw new Error('Token does not belong to user');
      }

      // Generate new access token with current user data
      const payload = {
        userId: currentUser._id,
        email: currentUser.email,
        name: currentUser.name,
        role: currentUser.role,
        isEmailVerified: currentUser.isEmailVerified
      };

      return {
        accessToken: this.generateAccessToken(payload),
        tokenType: 'Bearer',
        expiresIn: process.env.JWT_EXPIRES_IN || '15m'
      };
    } catch (error) {
      throw new Error('Error refreshing access token: ' + error.message);
    }
  }
}

module.exports = JWTUtils; 