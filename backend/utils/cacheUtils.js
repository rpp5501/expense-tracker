/**
 * Simple in-memory cache utility for analytics data
 * Can be easily upgraded to Redis for production scalability
 */

class CacheManager {
  constructor() {
    this.cache = new Map();
    this.defaultTTL = 15 * 60 * 1000; // 15 minutes in milliseconds
    
    // Cleanup expired entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  /**
   * Generate a cache key based on user ID and parameters
   */
  generateKey(userId, type, params = {}) {
    const sortedParams = Object.keys(params)
      .sort()
      .reduce((sorted, key) => {
        sorted[key] = params[key];
        return sorted;
      }, {});
    
    return `analytics:${userId}:${type}:${JSON.stringify(sortedParams)}`;
  }

  /**
   * Set a value in cache with optional TTL
   */
  set(key, value, ttl = this.defaultTTL) {
    const expiresAt = Date.now() + ttl;
    this.cache.set(key, {
      value,
      expiresAt,
      createdAt: Date.now()
    });
    
    console.log(`📦 Cache SET: ${key} (expires in ${Math.round(ttl / 1000)}s)`);
    return true;
  }

  /**
   * Get a value from cache
   */
  get(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      console.log(`📦 Cache MISS: ${key}`);
      return null;
    }
    
    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      console.log(`📦 Cache EXPIRED: ${key}`);
      return null;
    }
    
    console.log(`📦 Cache HIT: ${key} (age: ${Math.round((Date.now() - entry.createdAt) / 1000)}s)`);
    return entry.value;
  }

  /**
   * Delete a specific key
   */
  delete(key) {
    const deleted = this.cache.delete(key);
    if (deleted) {
      console.log(`📦 Cache DELETE: ${key}`);
    }
    return deleted;
  }

  /**
   * Delete all cache entries for a specific user
   */
  deleteUserCache(userId) {
    let deletedCount = 0;
    const userPrefix = `analytics:${userId}:`;
    
    for (const key of this.cache.keys()) {
      if (key.startsWith(userPrefix)) {
        this.cache.delete(key);
        deletedCount++;
      }
    }
    
    console.log(`📦 Cache CLEAR USER: ${userId} (${deletedCount} entries deleted)`);
    return deletedCount;
  }

  /**
   * Clear all cache entries
   */
  clear() {
    const size = this.cache.size;
    this.cache.clear();
    console.log(`📦 Cache CLEAR ALL: ${size} entries deleted`);
    return size;
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const now = Date.now();
    let expiredCount = 0;
    let totalAge = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        expiredCount++;
      } else {
        totalAge += now - entry.createdAt;
      }
    }
    
    const activeEntries = this.cache.size - expiredCount;
    
    return {
      totalEntries: this.cache.size,
      activeEntries,
      expiredEntries: expiredCount,
      averageAge: activeEntries > 0 ? Math.round(totalAge / activeEntries / 1000) : 0,
      memoryUsage: process.memoryUsage()
    };
  }

  /**
   * Remove expired entries from cache
   */
  cleanup() {
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`📦 Cache CLEANUP: ${cleanedCount} expired entries removed`);
    }
    
    return cleanedCount;
  }

  /**
   * Check if caching is enabled (can be controlled via environment)
   */
  isEnabled() {
    return process.env.DISABLE_CACHE !== 'true';
  }

  /**
   * Destroy the cache manager and cleanup intervals
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.clear();
  }
}

// Create singleton instance
const cacheManager = new CacheManager();

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('📦 Cache manager shutting down...');
  cacheManager.destroy();
});

process.on('SIGINT', () => {
  console.log('📦 Cache manager shutting down...');
  cacheManager.destroy();
});

module.exports = cacheManager;