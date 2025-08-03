/**
 * Pagination utility for API responses
 * Provides consistent pagination across different endpoints
 */

/**
 * Parse pagination parameters from query string
 * @param {Object} query - Request query parameters
 * @param {Object} options - Default options
 * @returns {Object} Parsed pagination parameters
 */
function parsePaginationParams(query, options = {}) {
  const defaults = {
    page: 1,
    limit: 20,
    maxLimit: 100
  };
  
  const config = { ...defaults, ...options };
  
  // Parse page number
  let page = parseInt(query.page) || config.page;
  page = Math.max(1, page);
  
  // Parse limit with maximum enforcement
  let limit = parseInt(query.limit) || config.limit;
  limit = Math.min(Math.max(1, limit), config.maxLimit);
  
  // Calculate offset
  const offset = (page - 1) * limit;
  
  return {
    page,
    limit,
    offset,
    maxLimit: config.maxLimit
  };
}

/**
 * Create pagination metadata for API responses
 * @param {Object} params - Pagination parameters
 * @param {number} totalCount - Total number of items
 * @param {string} baseUrl - Base URL for pagination links
 * @returns {Object} Pagination metadata
 */
function createPaginationMeta(params, totalCount, baseUrl = '') {
  const { page, limit } = params;
  const totalPages = Math.ceil(totalCount / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;
  
  const meta = {
    pagination: {
      currentPage: page,
      itemsPerPage: limit,
      totalItems: totalCount,
      totalPages,
      hasNextPage,
      hasPrevPage
    }
  };
  
  // Add navigation links if baseUrl is provided
  if (baseUrl) {
    meta.pagination.links = {
      self: `${baseUrl}?page=${page}&limit=${limit}`,
      first: `${baseUrl}?page=1&limit=${limit}`,
      last: `${baseUrl}?page=${totalPages}&limit=${limit}`
    };
    
    if (hasNextPage) {
      meta.pagination.links.next = `${baseUrl}?page=${page + 1}&limit=${limit}`;
    }
    
    if (hasPrevPage) {
      meta.pagination.links.prev = `${baseUrl}?page=${page - 1}&limit=${limit}`;
    }
  }
  
  return meta;
}

/**
 * Apply pagination to an array of data
 * @param {Array} data - Array to paginate
 * @param {Object} params - Pagination parameters
 * @returns {Array} Paginated data slice
 */
function paginateArray(data, params) {
  const { offset, limit } = params;
  return data.slice(offset, offset + limit);
}

/**
 * Apply pagination to MongoDB query
 * @param {Object} query - Mongoose query object
 * @param {Object} params - Pagination parameters
 * @returns {Object} Modified query with pagination
 */
function paginateMongoQuery(query, params) {
  const { offset, limit } = params;
  return query.skip(offset).limit(limit);
}

/**
 * Create a paginated response object
 * @param {Array} data - Paginated data
 * @param {Object} params - Pagination parameters
 * @param {number} totalCount - Total number of items
 * @param {string} baseUrl - Base URL for pagination links
 * @param {Object} additionalMeta - Additional metadata to include
 * @returns {Object} Complete paginated response
 */
function createPaginatedResponse(data, params, totalCount, baseUrl = '', additionalMeta = {}) {
  const paginationMeta = createPaginationMeta(params, totalCount, baseUrl);
  
  return {
    success: true,
    data: data,
    meta: {
      ...additionalMeta,
      ...paginationMeta,
      generatedAt: new Date().toISOString()
    }
  };
}

/**
 * Validate pagination parameters
 * @param {Object} params - Pagination parameters to validate
 * @returns {Object} Validation result
 */
function validatePaginationParams(params) {
  const errors = [];
  
  if (params.page < 1) {
    errors.push('Page number must be greater than 0');
  }
  
  if (params.limit < 1) {
    errors.push('Limit must be greater than 0');
  }
  
  if (params.limit > params.maxLimit) {
    errors.push(`Limit cannot exceed ${params.maxLimit}`);
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Express middleware for parsing pagination parameters
 * @param {Object} options - Configuration options
 * @returns {Function} Express middleware function
 */
function paginationMiddleware(options = {}) {
  return (req, res, next) => {
    try {
      const params = parsePaginationParams(req.query, options);
      const validation = validatePaginationParams(params);
      
      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          message: 'Invalid pagination parameters',
          code: 'INVALID_PAGINATION',
          errors: validation.errors
        });
      }
      
      // Attach pagination params to request object
      req.pagination = params;
      next();
    } catch (error) {
      console.error('Pagination middleware error:', error);
      res.status(500).json({
        success: false,
        message: 'Pagination processing error',
        code: 'PAGINATION_ERROR',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };
}

module.exports = {
  parsePaginationParams,
  createPaginationMeta,
  paginateArray,
  paginateMongoQuery,
  createPaginatedResponse,
  validatePaginationParams,
  paginationMiddleware
};