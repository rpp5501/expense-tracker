const User = require('../models/User');
const JWTUtils = require('../utils/jwtUtils');
const PasswordUtils = require('../utils/passwordUtils');

/**
 * Authentication Controller
 * Handles user authentication, registration, and account management
 */
class AuthController {

  /**
   * Register a new user
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async register(req, res) {
    try {
      const { name, email, password, confirmPassword } = req.body;

      // Validation
      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Name, email, and password are required'
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).json({
          success: false,
          message: 'Passwords do not match'
        });
      }

      // Validate password strength
      const passwordValidation = PasswordUtils.validatePasswordStrength(password);
      if (!passwordValidation.isValid) {
        return res.status(400).json({
          success: false,
          message: 'Password does not meet security requirements',
          errors: passwordValidation.errors
        });
      }

      // Check if user already exists
      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'User with this email already exists'
        });
      }

      // Create new user
      const user = new User({
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: password
      });

      await user.save();

      // Generate tokens
      const tokens = JWTUtils.generateTokens(user);

      // Generate email verification token
      const emailVerificationToken = JWTUtils.generateEmailVerificationToken(user);

      // Remove password from response
      const userResponse = user.toJSON();

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
          user: userResponse,
          ...tokens,
          emailVerificationToken
        }
      });

    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during registration',
        error: process.env.NODE_ENV === 'development' ? { message: error.message } : {}
      });
    }
  }

  /**
   * Authenticate user login
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async login(req, res) {
    try {
      const { email, password, rememberMe } = req.body;

      // Validation
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Email and password are required'
        });
      }

      // Find user and include password for comparison
      const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      // Check if user is active
      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'Account has been deactivated. Please contact support.'
        });
      }

      // Verify password
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      // Update last login
      await user.updateLastLogin();

      // Generate tokens with extended expiry if remember me is checked
      const tokenOptions = rememberMe ? {
        accessTokenExpiry: '24h',
        refreshTokenExpiry: '30d'
      } : {};

      const tokens = JWTUtils.generateTokens(user);

      // Remove password from response
      const userResponse = user.toJSON();

      res.json({
        success: true,
        message: 'Login successful',
        data: {
          user: userResponse,
          ...tokens
        }
      });

    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during login',
        error: process.env.NODE_ENV === 'development' ? { message: error.message } : {}
      });
    }
  }

  /**
   * Refresh access token using refresh token
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async refreshToken(req, res) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
      }

      // Verify refresh token
      const decoded = JWTUtils.verifyRefreshToken(refreshToken);

      // Find user
      const user = await User.findById(decoded.userId);
      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'User not found or account deactivated'
        });
      }

      // Generate new access token
      const newTokens = JWTUtils.refreshAccessToken(refreshToken, user);

      res.json({
        success: true,
        message: 'Token refreshed successfully',
        data: newTokens
      });

    } catch (error) {
      console.error('Token refresh error:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Invalid refresh token',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }

  /**
   * Logout user (blacklist tokens)
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async logout(req, res) {
    try {
      const token = JWTUtils.extractTokenFromHeader(req.headers.authorization);
      
      if (token) {
        // Create blacklist entry (in a real app, store this in Redis or database)
        const blacklistEntry = JWTUtils.createBlacklistEntry(token);
        // TODO: Store blacklistEntry in cache/database
      }

      res.json({
        success: true,
        message: 'Logout successful'
      });

    } catch (error) {
      console.error('Logout error:', error);
      res.status(500).json({
        success: false,
        message: 'Error during logout',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }

  /**
   * Get current user profile
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async getProfile(req, res) {
    try {
      // User is already attached to req by auth middleware
      const user = await User.findById(req.user.userId);
      
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        data: {
          user: user.toJSON()
        }
      });

    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching user profile',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }

  /**
   * Update user profile
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async updateProfile(req, res) {
    try {
      const { name, preferences } = req.body;
      const userId = req.user.userId;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Update allowed fields
      if (name) user.name = name.trim();
      if (preferences) {
        user.preferences = { ...user.preferences, ...preferences };
      }

      await user.save();

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: {
          user: user.toJSON()
        }
      });

    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Error updating profile',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }

  /**
   * Change user password
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async changePassword(req, res) {
    try {
      const { currentPassword, newPassword, confirmNewPassword } = req.body;
      const userId = req.user.userId;

      // Validation
      if (!currentPassword || !newPassword || !confirmNewPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password, new password, and confirmation are required'
        });
      }

      if (newPassword !== confirmNewPassword) {
        return res.status(400).json({
          success: false,
          message: 'New passwords do not match'
        });
      }

      // Validate new password strength
      const passwordValidation = PasswordUtils.validatePasswordStrength(newPassword);
      if (!passwordValidation.isValid) {
        return res.status(400).json({
          success: false,
          message: 'New password does not meet security requirements',
          errors: passwordValidation.errors
        });
      }

      // Find user with password
      const user = await User.findById(userId).select('+password');
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Verify current password
      const isCurrentPasswordValid = await user.comparePassword(currentPassword);
      if (!isCurrentPasswordValid) {
        return res.status(400).json({
          success: false,
          message: 'Current password is incorrect'
        });
      }

      // Update password
      user.password = newPassword;
      await user.save();

      res.json({
        success: true,
        message: 'Password changed successfully'
      });

    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json({
        success: false,
        message: 'Error changing password',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }

  /**
   * Verify email address
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async verifyEmail(req, res) {
    try {
      const { token } = req.params;

      if (!token) {
        return res.status(400).json({
          success: false,
          message: 'Verification token is required'
        });
      }

      // Verify email verification token
      const decoded = JWTUtils.verifyEmailVerificationToken(token);

      // Find and update user
      const user = await User.findById(decoded.userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      if (user.isEmailVerified) {
        return res.status(400).json({
          success: false,
          message: 'Email is already verified'
        });
      }

      user.isEmailVerified = true;
      await user.save();

      res.json({
        success: true,
        message: 'Email verified successfully',
        data: {
          user: user.toJSON()
        }
      });

    } catch (error) {
      console.error('Email verification error:', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Invalid or expired verification token',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }

  /**
   * Resend email verification
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   */
  static async resendEmailVerification(req, res) {
    try {
      const userId = req.user.userId;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      if (user.isEmailVerified) {
        return res.status(400).json({
          success: false,
          message: 'Email is already verified'
        });
      }

      // Generate new verification token
      const emailVerificationToken = JWTUtils.generateEmailVerificationToken(user);

      res.json({
        success: true,
        message: 'Verification email sent successfully',
        data: {
          emailVerificationToken
        }
      });

    } catch (error) {
      console.error('Resend verification error:', error);
      res.status(500).json({
        success: false,
        message: 'Error sending verification email',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  }
}

module.exports = AuthController; 