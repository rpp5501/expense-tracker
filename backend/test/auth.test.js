const request = require('supertest');

// Mock the database models to avoid database connection
jest.mock('../models/User', () => {
  const mockUser = jest.fn().mockImplementation((userData) => ({
    _id: 'mockUserId',
    name: userData.name,
    email: userData.email,
    password: userData.password,
    save: jest.fn().mockResolvedValue(true),
    toJSON: jest.fn().mockReturnValue({
      _id: 'mockUserId',
      name: userData.name,
      email: userData.email
    })
  }));
  
  mockUser.findOne = jest.fn();
  mockUser.findByEmail = jest.fn();
  mockUser.create = jest.fn();
  mockUser.deleteMany = jest.fn();
  
  return mockUser;
});

jest.mock('../config/database', () => ({
  connect: jest.fn(),
  getHealthCheck: jest.fn().mockResolvedValue({ database: { connected: true } }),
  createIndexes: jest.fn()
}));

// Mock JWT Utils
jest.mock('../utils/jwtUtils', () => ({
  generateTokens: jest.fn().mockReturnValue({
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token'
  }),
  generateEmailVerificationToken: jest.fn().mockReturnValue('mock-email-token'),
  extractTokenFromHeader: jest.fn(),
  verifyAccessToken: jest.fn()
}));

// Mock Password Utils
jest.mock('../utils/passwordUtils', () => ({
  validatePasswordStrength: jest.fn().mockReturnValue({ isValid: true, errors: [] }),
  hashPassword: jest.fn().mockResolvedValue('hashedPassword123'),
  comparePassword: jest.fn().mockResolvedValue(true)
}));

const app = require('../server');
const User = require('../models/User');

describe('Authentication Endpoints', () => {
  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user with valid data', async () => {
      const userData = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123'
      };

      // Mock User.findByEmail to return null (user doesn't exist)
      User.findByEmail.mockResolvedValue(null);

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
      expect(response.body.data).toHaveProperty('accessToken');
      expect(User.findByEmail).toHaveBeenCalledWith(userData.email);
    });

    it('should not register user with existing email', async () => {
      const userData = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
        confirmPassword: 'password123'
      };

      // Mock User.findByEmail to return existing user
      User.findByEmail.mockResolvedValue({ email: userData.email });

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(409);
      expect(response.body).toHaveProperty('message');
    });

    it('should not register user with short password', async () => {
      const userData = {
        name: 'Test User',
        email: 'test@example.com',
        password: '123'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'password123'
      };

      // Mock User.findOne with proper chaining for .select()
      const mockUser = {
        _id: 'mockUserId',
        name: 'Test User',
        email: loginData.email,
        isActive: true,
        comparePassword: jest.fn().mockResolvedValue(true),
        updateLastLogin: jest.fn().mockResolvedValue(true),
        toJSON: jest.fn().mockReturnValue({
          _id: 'mockUserId',
          name: 'Test User',
          email: loginData.email
        })
      };
      
      const mockQuery = {
        select: jest.fn().mockResolvedValue(mockUser)
      };
      User.findOne.mockReturnValue(mockQuery);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(response.body.data).toHaveProperty('accessToken');
      expect(User.findOne).toHaveBeenCalledWith({ email: loginData.email.toLowerCase() });
    });

    it('should not login with invalid password', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      // Mock User.findOne to return a user with comparePassword that returns false
      const mockUser = {
        _id: 'mockUserId',
        email: loginData.email,
        isActive: true,
        comparePassword: jest.fn().mockResolvedValue(false),
        updateLastLogin: jest.fn().mockResolvedValue(true),
        toJSON: jest.fn().mockReturnValue({
          _id: 'mockUserId',
          email: loginData.email
        })
      };
      
      const mockQuery = {
        select: jest.fn().mockResolvedValue(mockUser)
      };
      User.findOne.mockReturnValue(mockQuery);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData);

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('message');
    });

    it('should not login with non-existent email', async () => {
      const loginData = {
        email: 'nonexistent@example.com',
        password: 'password123'
      };

      // Mock User.findOne to return null (user not found)
      const mockQuery = {
        select: jest.fn().mockResolvedValue(null)
      };
      User.findOne.mockReturnValue(mockQuery);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData);

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('message');
    });

    it('should not login without email or password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });
  });
});