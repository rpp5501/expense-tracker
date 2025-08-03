const os = require('os');

/**
 * Performance monitoring middleware
 */
const performanceMonitoring = (req, res, next) => {
  const startTime = process.hrtime.bigint();
  const startCpuUsage = process.cpuUsage();
  const startMemoryUsage = process.memoryUsage();

  // Override res.end to capture response metrics
  const originalEnd = res.end;
  res.end = function(...args) {
    const endTime = process.hrtime.bigint();
    const endCpuUsage = process.cpuUsage(startCpuUsage);
    const endMemoryUsage = process.memoryUsage();

    // Calculate metrics
    const responseTime = Number(endTime - startTime) / 1000000; // Convert to milliseconds
    const cpuUsage = {
      user: endCpuUsage.user / 1000, // Convert to milliseconds
      system: endCpuUsage.system / 1000
    };
    const memoryDelta = {
      rss: endMemoryUsage.rss - startMemoryUsage.rss,
      heapUsed: endMemoryUsage.heapUsed - startMemoryUsage.heapUsed,
      heapTotal: endMemoryUsage.heapTotal - startMemoryUsage.heapTotal
    };

    // Log performance metrics
    const metrics = {
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      responseTime: Math.round(responseTime * 100) / 100,
      cpuUsage,
      memoryDelta,
      userAgent: req.headers['user-agent'],
      ip: req.ip
    };

    // Log slow requests (>1000ms)
    if (responseTime > 1000) {
      console.warn('🐌 Slow Request:', metrics);
    }

    // Log high memory usage (>10MB delta)
    if (Math.abs(memoryDelta.heapUsed) > 10 * 1024 * 1024) {
      console.warn('🧠 High Memory Usage:', metrics);
    }

    // Log to monitoring service (Sentry, DataDog, etc.)
    if (process.env.NODE_ENV === 'production') {
      // Example: send to external monitoring service
      // monitoringService.track('api_request', metrics);
    }

    // Store in response headers for debugging
    if (process.env.NODE_ENV === 'development') {
      res.setHeader('X-Response-Time', `${responseTime}ms`);
      res.setHeader('X-CPU-Usage', `${cpuUsage.user + cpuUsage.system}ms`);
      res.setHeader('X-Memory-Delta', `${Math.round(memoryDelta.heapUsed / 1024)}KB`);
    }

    originalEnd.apply(this, args);
  };

  next();
};

/**
 * System health monitoring
 */
const getSystemHealth = () => {
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  const uptime = process.uptime();
  
  return {
    timestamp: new Date().toISOString(),
    uptime: {
      process: Math.round(uptime),
      system: Math.round(os.uptime())
    },
    memory: {
      used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      rss: Math.round(memoryUsage.rss / 1024 / 1024),
      external: Math.round(memoryUsage.external / 1024 / 1024),
      free: Math.round(os.freemem() / 1024 / 1024),
      system: Math.round(os.totalmem() / 1024 / 1024)
    },
    cpu: {
      usage: {
        user: Math.round(cpuUsage.user / 1000),
        system: Math.round(cpuUsage.system / 1000)
      },
      cores: os.cpus().length,
      load: os.loadavg()
    },
    platform: {
      type: os.type(),
      platform: os.platform(),
      arch: os.arch(),
      release: os.release()
    }
  };
};

/**
 * Request rate limiting monitoring
 */
const rateLimitMonitoring = (req, res, next) => {
  const key = req.ip;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutes
  
  // Simple in-memory rate tracking (use Redis in production)
  if (!global.rateLimitStore) {
    global.rateLimitStore = new Map();
  }
  
  const userRequests = global.rateLimitStore.get(key) || [];
  const recentRequests = userRequests.filter(time => now - time < windowMs);
  
  recentRequests.push(now);
  global.rateLimitStore.set(key, recentRequests);
  
  // Add rate limit headers
  res.setHeader('X-RateLimit-Limit', '100');
  res.setHeader('X-RateLimit-Remaining', Math.max(0, 100 - recentRequests.length));
  res.setHeader('X-RateLimit-Reset', new Date(now + windowMs).toISOString());
  
  // Log high-frequency users
  if (recentRequests.length > 50) {
    console.warn(`🚨 High request frequency from IP: ${key}, count: ${recentRequests.length}`);
  }
  
  next();
};

/**
 * Error tracking and reporting
 */
const errorTracking = (error, req, res, next) => {
  const errorInfo = {
    timestamp: new Date().toISOString(),
    message: error.message,
    stack: error.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    body: req.body,
    params: req.params,
    query: req.query
  };

  // Log error
  console.error('🚨 Application Error:', errorInfo);

  // Send to error tracking service (Sentry, Bugsnag, etc.)
  if (process.env.NODE_ENV === 'production') {
    // Example: Sentry.captureException(error, { extra: errorInfo });
  }

  // Don't expose internal errors in production
  if (process.env.NODE_ENV === 'production') {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      code: 'INTERNAL_ERROR',
      timestamp: errorInfo.timestamp
    });
  } else {
    res.status(500).json({
      success: false,
      message: error.message,
      code: 'INTERNAL_ERROR',
      stack: error.stack,
      timestamp: errorInfo.timestamp
    });
  }
};

module.exports = {
  performanceMonitoring,
  getSystemHealth,
  rateLimitMonitoring,
  errorTracking
};