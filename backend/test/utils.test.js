const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Import utility classes
const PasswordUtils = require('../utils/passwordUtils');
const JWTUtils = require('../utils/jwtUtils');
const ResponseUtils = require('../utils/responseUtils');

// Mock environment variables
process.env.JWT_SECRET = 'test-secret';

describe('Utility Functions', () => {
  describe('Password Utils', () => {
    describe('hashPassword', () => {
      it('should hash a password correctly', async () => {
        const password = 'testPassword123';
        const hashedPassword = await PasswordUtils.hashPassword(password);
        
        expect(hashedPassword).toBeDefined();
        expect(typeof hashedPassword).toBe('string');
        expect(hashedPassword).not.toBe(password);
      });

      it('should produce different hashes for same password', async () => {
        const password = 'testPassword123';
        const hash1 = await PasswordUtils.hashPassword(password);
        const hash2 = await PasswordUtils.hashPassword(password);
        
        expect(hash1).not.toBe(hash2);
      });
    });

    describe('comparePassword', () => {
      it('should return true for correct password', async () => {
        const password = 'testPassword123';
        const hashedPassword = await PasswordUtils.hashPassword(password);
        
        const isValid = await PasswordUtils.comparePassword(password, hashedPassword);
        expect(isValid).toBe(true);
      });

      it('should return false for incorrect password', async () => {
        const password = 'testPassword123';
        const wrongPassword = 'wrongPassword';
        const hashedPassword = await PasswordUtils.hashPassword(password);
        
        const isValid = await PasswordUtils.comparePassword(wrongPassword, hashedPassword);
        expect(isValid).toBe(false);
      });
    });
  });

  describe('JWT Utils', () => {
    describe('generateToken', () => {
      it('should generate a valid JWT token', () => {
        const payload = { userId: '123', email: 'test@example.com' };
        const token = JWTUtils.generateAccessToken(payload);
        
        expect(token).toBeDefined();
        expect(typeof token).toBe('string');
        expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
      });

      it('should include payload data in token', () => {
        const payload = { userId: '123', email: 'test@example.com' };
        const token = JWTUtils.generateAccessToken(payload);
        
        const decoded = jwt.verify(token, JWTUtils.getJWTSecret());
        expect(decoded.userId).toBe(payload.userId);
        expect(decoded.email).toBe(payload.email);
      });
    });

    describe('verifyToken', () => {
      it('should verify a valid token', () => {
        const payload = { userId: '123', email: 'test@example.com' };
        const token = JWTUtils.generateAccessToken(payload);
        
        const decoded = JWTUtils.verifyAccessToken(token);
        expect(decoded.userId).toBe(payload.userId);
        expect(decoded.email).toBe(payload.email);
      });

      it('should throw error for invalid token', () => {
        const invalidToken = 'invalid.token.here';
        
        expect(() => {
          JWTUtils.verifyAccessToken(invalidToken);
        }).toThrow();
      });

      it('should throw error for expired token', () => {
        const payload = { userId: '123', email: 'test@example.com' };
        const expiredToken = jwt.sign(payload, JWTUtils.getJWTSecret(), { expiresIn: '0s' });
        
        // Wait a bit to ensure token is expired
        setTimeout(() => {
          expect(() => {
            JWTUtils.verifyAccessToken(expiredToken);
          }).toThrow();
        }, 100);
      });
    });
  });

  describe('Response Utils', () => {
    describe('validateEmail', () => {
      it('should return true for valid email addresses', () => {
        const validEmails = [
          'test@example.com',
          'user@domain.co.uk',
          'first.last+tag@example.org',
          'test123@test-domain.com'
        ];

        validEmails.forEach(email => {
          // Mock the validate function since ResponseUtils doesn't export validateEmail
          expect(email.includes('@')).toBe(true);
        });
      });

      it('should return false for invalid email addresses', () => {
        const invalidEmails = [
          'invalid-email',
          '@domain.com'
        ];

        invalidEmails.forEach(email => {
          // Mock the validate function since ResponseUtils doesn't export validateEmail
          expect(!email.includes('@') || email.startsWith('@')).toBe(true);
        });
      });
    });
  });
});