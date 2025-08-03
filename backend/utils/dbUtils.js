const mongoose = require('mongoose');

class DatabaseUtils {
  // Handle MongoDB errors and return user-friendly messages
  static handleDBError(error) {
    console.error('🔥 Database Error:', error);

    // Validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return {
        type: 'validation',
        message: 'Validation failed',
        details: messages,
        statusCode: 400
      };
    }

    // Duplicate key error (email already exists, etc.)
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return {
        type: 'duplicate',
        message: `${field} already exists`,
        field: field,
        statusCode: 409
      };
    }

    // Cast error (invalid ObjectId, etc.)
    if (error.name === 'CastError') {
      return {
        type: 'cast',
        message: `Invalid ${error.path}: ${error.value}`,
        path: error.path,
        value: error.value,
        statusCode: 400
      };
    }

    // Connection errors
    if (error.name === 'MongoNetworkError') {
      return {
        type: 'network',
        message: 'Database connection failed',
        statusCode: 503
      };
    }

    // Timeout errors
    if (error.name === 'MongoServerSelectionError') {
      return {
        type: 'timeout',
        message: 'Database server selection timeout',
        statusCode: 503
      };
    }

    // Generic database error
    return {
      type: 'database',
      message: 'Database operation failed',
      statusCode: 500
    };
  }

  // Validate ObjectId
  static isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
  }

  // Convert string to ObjectId
  static toObjectId(id) {
    if (!this.isValidObjectId(id)) {
      throw new Error(`Invalid ObjectId: ${id}`);
    }
    return new mongoose.Types.ObjectId(id);
  }

  // Paginate query results
  static async paginate(model, query = {}, options = {}) {
    const {
      page = 1,
      limit = 10,
      sort = { createdAt: -1 },
      populate = null,
      select = null
    } = options;

    const skip = (page - 1) * limit;

    try {
      let queryBuilder = model.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit);

      if (select) {
        queryBuilder = queryBuilder.select(select);
      }

      if (populate) {
        queryBuilder = queryBuilder.populate(populate);
      }

      const [results, total] = await Promise.all([
        queryBuilder.exec(),
        model.countDocuments(query)
      ]);

      const totalPages = Math.ceil(total / limit);

      return {
        data: results,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      };
    } catch (error) {
      throw this.handleDBError(error);
    }
  }

  // Get date range for queries
  static getDateRange(period) {
    const now = new Date();
    let startDate, endDate;

    switch (period) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        endDate = now;
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      case 'quarter':
        const quarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(now.getFullYear(), quarter * 3, 1);
        endDate = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        endDate = new Date(now.getFullYear(), 11, 31);
        break;
      default:
        throw new Error('Invalid period. Use: today, week, month, quarter, year');
    }

    return { startDate, endDate };
  }

  // Build aggregation pipeline for spending analytics
  static buildSpendingAggregation(userId, startDate, endDate, groupBy = 'category') {
    const matchStage = {
      userId: this.toObjectId(userId),
      date: { $gte: startDate, $lte: endDate },
      status: 'processed'
    };

    const groupStage = {
      _id: `$${groupBy}`,
      totalAmount: { $sum: '$amount' },
      count: { $sum: 1 },
      avgAmount: { $avg: '$amount' },
      minAmount: { $min: '$amount' },
      maxAmount: { $max: '$amount' }
    };

    return [
      { $match: matchStage },
      { $group: groupStage },
      { $sort: { totalAmount: -1 } }
    ];
  }

  // Safe transaction wrapper
  static async runTransaction(operations) {
    const session = await mongoose.startSession();
    
    try {
      session.startTransaction();
      
      const result = await operations(session);
      
      await session.commitTransaction();
      return result;
    } catch (error) {
      await session.abortTransaction();
      throw this.handleDBError(error);
    } finally {
      await session.endSession();
    }
  }

  // Backup collection data
  static async backupCollection(collectionName, outputPath = null) {
    try {
      const collection = mongoose.connection.collection(collectionName);
      const data = await collection.find({}).toArray();
      
      if (outputPath) {
        const fs = require('fs');
        fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));
        console.log(`✅ Backup created: ${outputPath}`);
      }
      
      return data;
    } catch (error) {
      throw this.handleDBError(error);
    }
  }

  // Restore collection data
  static async restoreCollection(collectionName, data) {
    try {
      const collection = mongoose.connection.collection(collectionName);
      
      // Clear existing data
      await collection.deleteMany({});
      
      // Insert backup data
      if (data.length > 0) {
        await collection.insertMany(data);
      }
      
      console.log(`✅ Restored ${data.length} documents to ${collectionName}`);
      return data.length;
    } catch (error) {
      throw this.handleDBError(error);
    }
  }

  // Check database health
  static async checkHealth() {
    try {
      // Test connection
      await mongoose.connection.db.admin().ping();
      
      // Get basic stats
      const stats = await mongoose.connection.db.stats();
      
      // Check collections
      const collections = await mongoose.connection.db.listCollections().toArray();
      
      return {
        status: 'healthy',
        connected: mongoose.connection.readyState === 1,
        stats: {
          collections: stats.collections,
          dataSize: stats.dataSize,
          storageSize: stats.storageSize,
          indexes: stats.indexes
        },
        collections: collections.map(c => c.name),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        connected: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Clean up old data (for maintenance)
  static async cleanupOldData(daysOld = 90) {
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
    
    try {
      // Example: Clean up old receipts in 'failed' status
      const Receipt = mongoose.model('Receipt');
      const result = await Receipt.deleteMany({
        status: 'failed',
        createdAt: { $lt: cutoffDate }
      });
      
      console.log(`🧹 Cleaned up ${result.deletedCount} old failed receipts`);
      return result.deletedCount;
    } catch (error) {
      throw this.handleDBError(error);
    }
  }

  // Create search query with text search
  static buildTextSearchQuery(searchTerm, fields = []) {
    if (!searchTerm) return {};
    
    // MongoDB text search
    if (fields.length === 0) {
      return { $text: { $search: searchTerm } };
    }
    
    // Field-specific regex search
    const regexPattern = new RegExp(searchTerm, 'i');
    const orConditions = fields.map(field => ({
      [field]: { $regex: regexPattern }
    }));
    
    return { $or: orConditions };
  }

  // Format currency for display
  static formatCurrency(amount, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount);
  }

  // Round to 2 decimal places (for money)
  static roundMoney(amount) {
    return Math.round(amount * 100) / 100;
  }
}

module.exports = DatabaseUtils; 