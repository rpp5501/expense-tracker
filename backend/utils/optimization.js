/**
 * Backend performance optimization utilities
 */

const compression = require('compression');
const helmet = require('helmet');

/**
 * Image optimization and resizing
 */
const optimizeImage = async (buffer, options = {}) => {
  const sharp = require('sharp');
  
  const {
    width = 800,
    height = 600,
    quality = 80,
    format = 'jpeg'
  } = options;

  try {
    const optimized = await sharp(buffer)
      .resize(width, height, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality, progressive: true })
      .png({ compressionLevel: 9 })
      .webp({ quality: quality - 10 })
      .toFormat(format)
      .toBuffer();

    return optimized;
  } catch (error) {
    console.error('Image optimization failed:', error);
    return buffer; // Return original if optimization fails
  }
};

/**
 * Response compression middleware
 */
const compressionMiddleware = compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6,
  threshold: 1024,
  memLevel: 8
});

/**
 * Security headers middleware
 */
const securityMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
});

/**
 * Database query optimization
 */
const optimizeQuery = (query, options = {}) => {
  // Add common optimizations
  if (options.limit && !query.options.limit) {
    query.limit(Math.min(options.limit, 100)); // Cap at 100
  }

  if (options.sort && !query.options.sort) {
    query.sort(options.sort);
  }

  // Add projection to limit fields
  if (options.select && !query.options.select) {
    query.select(options.select);
  }

  // Add population if needed
  if (options.populate) {
    query.populate(options.populate);
  }

  return query;
};

/**
 * Memory-efficient pagination
 */
const paginateResults = async (model, query = {}, options = {}) => {
  const {
    page = 1,
    limit = 20,
    sort = { createdAt: -1 },
    select = null,
    populate = null
  } = options;

  const skip = (page - 1) * limit;
  const maxLimit = 100;
  const actualLimit = Math.min(limit, maxLimit);

  const [results, total] = await Promise.all([
    model
      .find(query)
      .select(select)
      .populate(populate)
      .sort(sort)
      .skip(skip)
      .limit(actualLimit)
      .lean(), // Use lean() for better performance
    model.countDocuments(query)
  ]);

  return {
    results,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(total / actualLimit),
      totalItems: total,
      itemsPerPage: actualLimit,
      hasNextPage: page < Math.ceil(total / actualLimit),
      hasPrevPage: page > 1
    }
  };
};

/**
 * Cache implementation (simple in-memory, use Redis in production)
 */
class SimpleCache {
  constructor(ttl = 300000) { // 5 minutes default
    this.cache = new Map();
    this.ttl = ttl;
  }

  set(key, value, customTTL = null) {
    const expiry = Date.now() + (customTTL || this.ttl);
    this.cache.set(key, { value, expiry });
  }

  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }

    return item.value;
  }

  delete(key) {
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  // Clean expired entries
  cleanup() {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiry) {
        this.cache.delete(key);
      }
    }
  }
}

/**
 * Global cache instance
 */
const cache = new SimpleCache();

// Cleanup expired cache entries every 5 minutes
setInterval(() => cache.cleanup(), 5 * 60 * 1000);

/**
 * Caching middleware
 */
const cacheMiddleware = (duration = 300) => {
  return (req, res, next) => {
    const key = req.originalUrl;
    const cached = cache.get(key);

    if (cached) {
      console.log(`🚀 Cache hit: ${key}`);
      return res.json(cached);
    }

    // Override res.json to cache the response
    const originalJson = res.json;
    res.json = function(data) {
      cache.set(key, data, duration * 1000);
      console.log(`💾 Cached response: ${key}`);
      originalJson.call(this, data);
    };

    next();
  };
};

/**
 * Batch processing utility
 */
const batchProcess = async (items, processor, batchSize = 10) => {
  const results = [];
  
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(item => processor(item))
    );
    results.push(...batchResults);
    
    // Small delay between batches to prevent overwhelming
    if (i + batchSize < items.length) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }
  
  return results;
};

module.exports = {
  optimizeImage,
  compressionMiddleware,
  securityMiddleware,
  optimizeQuery,
  paginateResults,
  cache,
  cacheMiddleware,
  batchProcess
};