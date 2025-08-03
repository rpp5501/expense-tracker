const express = require('express');
const router = express.Router();
const { getSystemHealth } = require('../middleware/monitoring');

/**
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  const health = getSystemHealth();
  
  // Determine health status
  const memoryUsagePercent = (health.memory.used / health.memory.total) * 100;
  const isHealthy = memoryUsagePercent < 90 && health.uptime.process > 0;
  
  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'unhealthy',
    timestamp: health.timestamp,
    uptime: health.uptime,
    memory: health.memory,
    cpu: health.cpu,
    platform: health.platform,
    checks: {
      memory: memoryUsagePercent < 90,
      uptime: health.uptime.process > 0
    }
  });
});

/**
 * Detailed metrics endpoint (admin only)
 */
router.get('/metrics', (req, res) => {
  // In production, add authentication check
  if (process.env.NODE_ENV === 'production' && !req.headers['x-admin-key']) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const health = getSystemHealth();
  const processInfo = {
    pid: process.pid,
    version: process.version,
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.versions,
    argv: process.argv,
    execPath: process.execPath,
    cwd: process.cwd()
  };

  res.json({
    timestamp: health.timestamp,
    system: health,
    process: processInfo,
    environment: {
      nodeEnv: process.env.NODE_ENV,
      port: process.env.PORT,
      hasDatabase: !!process.env.MONGODB_URI,
      hasJWT: !!process.env.JWT_SECRET,
      hasAI: !!process.env.AIML_API_KEY
    }
  });
});

/**
 * Performance summary endpoint
 */
router.get('/performance', (req, res) => {
  const summary = {
    timestamp: new Date().toISOString(),
    server: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage()
    },
    requests: {
      // This would typically come from a monitoring store
      total: global.requestCount || 0,
      errors: global.errorCount || 0,
      avgResponseTime: global.avgResponseTime || 0
    }
  };

  res.json(summary);
});

/**
 * Reset metrics endpoint (development only)
 */
router.post('/reset', (req, res) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(403).json({ error: 'Not allowed in production' });
  }

  // Reset global counters
  global.requestCount = 0;
  global.errorCount = 0;
  global.avgResponseTime = 0;
  global.rateLimitStore = new Map();

  res.json({ message: 'Metrics reset successfully' });
});

module.exports = router;