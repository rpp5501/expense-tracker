/**
 * Rate Limiting Middleware
 * Simple in-memory rate limiting for authentication endpoints
 * In production, use Redis-based rate limiting like express-rate-limit with Redis store
 */

// In-memory storage for rate limiting (use Redis in production)
const rateLimitStore = new Map();

/**
 * Clean up old entries every 15 minutes
 */
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of rateLimitStore.entries()) {
    if (now > data.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 15 * 60 * 1000);

/**
 * Generic rate limiting function
 * @param {Object} options - Rate limiting options
 * @returns {Function} - Express middleware function
 */
function createRateLimit(options = {}) {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 5, // 5 requests per window
    message = 'Too many requests, please try again later.',
    skipSuccessfulRequests = false,
    keyGenerator = (req) => req.ip || 'unknown'
  } = options;

  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();
    
    // Get or create rate limit data for this key
    let rateLimitData = rateLimitStore.get(key);
    
    if (!rateLimitData || now > rateLimitData.resetTime) {
      // Create new rate limit data
      rateLimitData = {
        count: 0,
        resetTime: now + windowMs,
        firstRequest: now
      };
      rateLimitStore.set(key, rateLimitData);
    }

    // Check if limit exceeded
    if (rateLimitData.count >= max) {
      const timeUntilReset = Math.ceil((rateLimitData.resetTime - now) / 1000);
      
      return res.status(429).json({
        success: false,
        message: message,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: timeUntilReset,
        limit: max,
        windowMs: windowMs
      });
    }

    // Increment counter
    rateLimitData.count += 1;
    rateLimitStore.set(key, rateLimitData);

    // Add rate limit headers
    res.set({
      'X-RateLimit-Limit': max,
      'X-RateLimit-Remaining': Math.max(0, max - rateLimitData.count),
      'X-RateLimit-Reset': new Date(rateLimitData.resetTime).toISOString()
    });

    // If this is a successful response and skipSuccessfulRequests is true,
    // we'll decrement the counter in a response interceptor
    if (skipSuccessfulRequests) {
      const originalSend = res.send;
      res.send = function(data) {
        if (res.statusCode < 400) {
          // Success response, decrement counter
          const currentData = rateLimitStore.get(key);
          if (currentData) {
            currentData.count = Math.max(0, currentData.count - 1);
            rateLimitStore.set(key, currentData);
          }
        }
        return originalSend.call(this, data);
      };
    }

    next();
  };
}

/**
 * Rate limiting configurations for different endpoints
 */
const RateLimitMiddleware = {
  
  // Login attempts: 5 per 15 minutes per IP
  login: createRateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,
    message: 'Too many login attempts, please try again in 15 minutes.',
    skipSuccessfulRequests: true, // Don't count successful logins
    keyGenerator: (req) => `login:${req.ip}`
  }),

  // Registration: 3 per hour per IP
  register: createRateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3,
    message: 'Too many registration attempts, please try again in 1 hour.',
    keyGenerator: (req) => `register:${req.ip}`
  }),

  // Token refresh: 10 per 5 minutes per IP
  refresh: createRateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 10,
    message: 'Too many token refresh attempts, please try again later.',
    keyGenerator: (req) => `refresh:${req.ip}`
  }),

  // Password change: 3 per hour per user
  changePassword: createRateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3,
    message: 'Too many password change attempts, please try again in 1 hour.',
    keyGenerator: (req) => `changePassword:${req.user?.userId || req.ip}`
  }),

  // Email verification resend: 3 per 10 minutes per user
  resendVerification: createRateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 3,
    message: 'Too many verification email requests, please try again in 10 minutes.',
    keyGenerator: (req) => `resendVerification:${req.user?.userId || req.ip}`
  }),

  // Generic API rate limit: 100 per 15 minutes per IP (for authenticated users)
  api: createRateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    message: 'Too many API requests, please try again later.',
    keyGenerator: (req) => {
      // Higher limits for authenticated users
      if (req.user?.userId) {
        return `api:user:${req.user.userId}`;
      }
      return `api:ip:${req.ip}`;
    }
  }),

  // Strict rate limit for sensitive operations: 2 per 10 minutes
  sensitive: createRateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 2,
    message: 'Too many attempts for sensitive operation, please try again in 10 minutes.',
    keyGenerator: (req) => `sensitive:${req.user?.userId || req.ip}`
  }),

  // Analytics requests: 20 per 5 minutes per user (more generous for analytics)
  analytics: createRateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 20,
    message: 'Too many analytics requests, please try again in 5 minutes.',
    skipSuccessfulRequests: true, // Don't count successful analytics requests
    keyGenerator: (req) => `analytics:${req.user?.userId || req.ip}`
  })
};

module.exports = RateLimitMiddleware; 