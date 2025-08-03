const bcrypt = require('bcryptjs');
const crypto = require('crypto');

/**
 * Password validation and hashing utilities
 */
class PasswordUtils {
  
  /**
   * Validate password strength
   * @param {string} password - Password to validate
   * @returns {Object} - Validation result with isValid boolean and array of errors
   */
  static validatePasswordStrength(password) {
    const errors = [];
    const minLength = 6;
    const maxLength = 128;

    // Check length
    if (!password || password.length < minLength) {
      errors.push(`Password must be at least ${minLength} characters long`);
    }
    
    if (password && password.length > maxLength) {
      errors.push(`Password must be no more than ${maxLength} characters long`);
    }

    // Check for at least one lowercase letter
    if (password && !/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    // Check for at least one uppercase letter
    if (password && !/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    // Check for at least one number
    if (password && !/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    // Check for at least one special character
    if (password && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    // Check for common patterns
    if (password && /(.)\1{2,}/.test(password)) {
      errors.push('Password cannot contain more than 2 consecutive identical characters');
    }

    // Check for common weak passwords
    const commonPasswords = [
      'password', '123456', '123456789', 'qwerty', 'abc123', 
      'password123', 'admin', 'letmein', 'welcome', 'monkey'
    ];
    
    if (password && commonPasswords.includes(password.toLowerCase())) {
      errors.push('Password is too common and easily guessable');
    }

    return {
      isValid: errors.length === 0,
      errors: errors,
      strength: this.calculatePasswordStrength(password)
    };
  }

  /**
   * Calculate password strength score
   * @param {string} password - Password to analyze
   * @returns {Object} - Strength score and level
   */
  static calculatePasswordStrength(password) {
    if (!password) return { score: 0, level: 'Very Weak' };

    let score = 0;
    const checks = {
      length: password.length >= 8,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      numbers: /\d/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
      longLength: password.length >= 12,
      variety: new Set(password).size >= password.length * 0.7
    };

    // Score based on criteria met
    Object.values(checks).forEach(check => {
      if (check) score += 1;
    });

    // Determine strength level
    let level;
    if (score <= 2) level = 'Very Weak';
    else if (score <= 3) level = 'Weak';
    else if (score <= 4) level = 'Fair';
    else if (score <= 5) level = 'Good';
    else if (score <= 6) level = 'Strong';
    else level = 'Very Strong';

    return {
      score,
      level,
      checks
    };
  }

  /**
   * Hash password with bcrypt
   * @param {string} password - Plain text password
   * @param {number} saltRounds - Number of salt rounds (default: 12)
   * @returns {Promise<string>} - Hashed password
   */
  static async hashPassword(password, saltRounds = 12) {
    try {
      const salt = await bcrypt.genSalt(saltRounds);
      return await bcrypt.hash(password, salt);
    } catch (error) {
      throw new Error('Error hashing password: ' + error.message);
    }
  }

  /**
   * Compare password with hash
   * @param {string} password - Plain text password
   * @param {string} hash - Hashed password
   * @returns {Promise<boolean>} - Whether password matches hash
   */
  static async comparePassword(password, hash) {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      throw new Error('Error comparing password: ' + error.message);
    }
  }

  /**
   * Generate secure random password
   * @param {number} length - Password length (default: 12)
   * @param {Object} options - Options for password generation
   * @returns {string} - Generated password
   */
  static generateSecurePassword(length = 12, options = {}) {
    const defaults = {
      lowercase: true,
      uppercase: true,
      numbers: true,
      special: true,
      excludeSimilar: true // Exclude similar looking characters
    };

    const config = { ...defaults, ...options };

    let charset = '';
    if (config.lowercase) charset += 'abcdefghijklmnopqrstuvwxyz';
    if (config.uppercase) charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (config.numbers) charset += '0123456789';
    if (config.special) charset += '!@#$%^&*()_+-=[]{}|;:,.<>?';

    // Remove similar looking characters if requested
    if (config.excludeSimilar) {
      charset = charset.replace(/[0O1lI]/g, '');
    }

    let password = '';
    for (let i = 0; i < length; i++) {
      const randomIndex = crypto.randomInt(0, charset.length);
      password += charset[randomIndex];
    }

    return password;
  }

  /**
   * Generate password reset token
   * @returns {Object} - Token and expiry time
   */
  static generateResetToken() {
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 3600000); // 1 hour from now

    return {
      token,
      expires,
      hashedToken: crypto.createHash('sha256').update(token).digest('hex')
    };
  }

  /**
   * Validate password reset token
   * @param {string} token - Token to validate
   * @param {string} hashedToken - Stored hashed token
   * @param {Date} expires - Token expiry date
   * @returns {boolean} - Whether token is valid
   */
  static validateResetToken(token, hashedToken, expires) {
    if (!token || !hashedToken || !expires) return false;
    
    const currentTime = new Date();
    if (currentTime > expires) return false;

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return tokenHash === hashedToken;
  }

  /**
   * Check if password has been pwned (breached)
   * This would typically call an external API like HaveIBeenPwned
   * For now, returns a placeholder implementation
   * @param {string} password - Password to check
   * @returns {Promise<Object>} - Whether password has been breached
   */
  static async checkPasswordBreach(password) {
    // Placeholder implementation
    // In production, you would call HaveIBeenPwned API
    const sha1Hash = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
    
    return {
      isBreached: false,
      breachCount: 0,
      hash: sha1Hash,
      message: 'Password breach check not implemented in this demo'
    };
  }

  /**
   * Generate secure session token
   * @returns {string} - Secure random token
   */
  static generateSessionToken() {
    return crypto.randomBytes(64).toString('hex');
  }
}

module.exports = PasswordUtils; 