const mongoose = require('mongoose');

class DatabaseConfig {
  constructor() {
    this.isConnected = false;
    this.connection = null;
    this.connectionAttempts = 0;
    this.maxRetries = 5;
    this.retryDelay = 5000; // 5 seconds
  }

  // Database connection configuration options
  getConnectionOptions() {
    return {
      // Connection pool settings
      maxPoolSize: 10, // Maximum number of connections in the pool
      serverSelectionTimeoutMS: 5000, // How long to try selecting a server
      socketTimeoutMS: 45000, // How long a socket is allowed to be inactive
      family: 4, // Use IPv4, skip trying IPv6
    };
  }

  // Connect to MongoDB with retry logic
  async connect(connectionString) {
    if (this.isConnected) {
      console.log('🔄 Database already connected');
      return this.connection;
    }

    if (!connectionString) {
      throw new Error('❌ MongoDB connection string is required');
    }

    this.connectionAttempts++;
    
    try {
      console.log(`🔗 Attempting to connect to MongoDB (attempt ${this.connectionAttempts})...`);
      
      const options = this.getConnectionOptions();
      await mongoose.connect(connectionString, options);
      
      this.connection = mongoose.connection;
      this.isConnected = true;
      this.connectionAttempts = 0;
      
      // Setup connection event listeners
      this.setupEventListeners();
      
      console.log('✅ MongoDB connected successfully');
      console.log(`📊 Database: ${this.connection.name}`);
      console.log(`🏠 Host: ${this.connection.host}:${this.connection.port}`);
      
      return this.connection;
    } catch (error) {
      console.error(`❌ MongoDB connection error (attempt ${this.connectionAttempts}):`, error.message);
      
      if (this.connectionAttempts < this.maxRetries) {
        console.log(`⏳ Retrying in ${this.retryDelay / 1000} seconds...`);
        await this.sleep(this.retryDelay);
        return this.connect(connectionString);
      } else {
        console.error('💥 Maximum connection attempts reached. Exiting...');
        process.exit(1);
      }
    }
  }

  // Setup database connection event listeners
  setupEventListeners() {
    if (!this.connection) return;

    // Connection events
    this.connection.on('connected', () => {
      console.log('🔗 Mongoose connected to MongoDB');
    });

    this.connection.on('error', (error) => {
      console.error('❌ Mongoose connection error:', error);
    });

    this.connection.on('disconnected', () => {
      console.log('🔌 Mongoose disconnected from MongoDB');
      this.isConnected = false;
    });

    this.connection.on('reconnected', () => {
      console.log('🔄 Mongoose reconnected to MongoDB');
      this.isConnected = true;
    });

    // Process events
    process.on('SIGINT', () => {
      this.disconnect('app termination (SIGINT)');
    });

    process.on('SIGTERM', () => {
      this.disconnect('app termination (SIGTERM)');
    });
  }

  // Gracefully disconnect from database
  async disconnect(reason = 'manual disconnect') {
    if (this.connection && this.isConnected) {
      try {
        await this.connection.close();
        console.log(`🔌 MongoDB disconnected due to: ${reason}`);
        this.isConnected = false;
        this.connection = null;
      } catch (error) {
        console.error('❌ Error during disconnect:', error);
      }
    }
  }

  // Get connection status
  getStatus() {
    return {
      isConnected: this.isConnected,
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      name: mongoose.connection.name,
      collections: Object.keys(mongoose.connection.collections),
    };
  }

  // Ping database to check connectivity
  async ping() {
    try {
      await mongoose.connection.db.admin().ping();
      return { success: true, timestamp: new Date().toISOString() };
    } catch (error) {
      return { success: false, error: error.message, timestamp: new Date().toISOString() };
    }
  }

  // Get database statistics
  async getStats() {
    try {
      if (!this.isConnected) {
        throw new Error('Database not connected');
      }

      const stats = await mongoose.connection.db.stats();
      return {
        collections: stats.collections,
        dataSize: stats.dataSize,
        storageSize: stats.storageSize,
        indexes: stats.indexes,
        indexSize: stats.indexSize,
        avgObjSize: stats.avgObjSize,
        objects: stats.objects,
      };
    } catch (error) {
      console.error('❌ Error getting database stats:', error);
      return null;
    }
  }

  // Create database indexes for optimization
  async createIndexes() {
    try {
      console.log('📊 Creating database indexes...');
      
      // Import models to ensure schemas are registered
      require('../models/User');
      require('../models/Receipt');
      require('../models/Analytics');
      
      // Create indexes for each collection
      const User = mongoose.model('User');
      const Receipt = mongoose.model('Receipt');
      const Analytics = mongoose.model('Analytics');
      
      // User indexes (email is already unique by schema)
      await User.collection.createIndex({ createdAt: -1 });
      await User.collection.createIndex({ lastLogin: -1 });
      await User.collection.createIndex({ isActive: 1 });
      
      // Receipt indexes
      await Receipt.collection.createIndex({ userId: 1, date: -1 });
      await Receipt.collection.createIndex({ userId: 1, category: 1 });
      await Receipt.collection.createIndex({ userId: 1, status: 1 });
      await Receipt.collection.createIndex({ userId: 1, createdAt: -1 });
      await Receipt.collection.createIndex({ 
        merchantName: 'text', 
        'extractedData.items.name': 'text' 
      });
      await Receipt.collection.createIndex({ merchantName: 1 });
      await Receipt.collection.createIndex({ amount: -1 });
      
      // Analytics indexes
      await Analytics.collection.createIndex({ userId: 1, month: 1 }, { unique: true });
      await Analytics.collection.createIndex({ userId: 1, createdAt: -1 });
      await Analytics.collection.createIndex({ 'anomalies.severity': 1 });
      await Analytics.collection.createIndex({ 'insights.priority': 1 });
      await Analytics.collection.createIndex({ totalSpending: -1 });
      
      console.log('✅ Database indexes created successfully');
    } catch (error) {
      console.error('❌ Error creating database indexes:', error);
      throw error;
    }
  }

  // Drop all indexes (for development/testing)
  async dropIndexes() {
    try {
      console.log('🗑️ Dropping database indexes...');
      
      const collections = ['users', 'receipts', 'analytics'];
      
      for (const collectionName of collections) {
        try {
          const collection = mongoose.connection.collection(collectionName);
          await collection.dropIndexes();
          console.log(`✅ Dropped indexes for ${collectionName}`);
        } catch (error) {
          if (error.message.includes('ns not found')) {
            console.log(`⚠️ Collection ${collectionName} not found, skipping...`);
          } else {
            console.error(`❌ Error dropping indexes for ${collectionName}:`, error.message);
          }
        }
      }
      
      console.log('✅ Database indexes dropped successfully');
    } catch (error) {
      console.error('❌ Error dropping database indexes:', error);
      throw error;
    }
  }

  // Utility function for sleep/delay
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Health check endpoint data
  async getHealthCheck() {
    const status = this.getStatus();
    const ping = await this.ping();
    const stats = await this.getStats();
    
    return {
      database: {
        connected: status.isConnected,
        host: status.host,
        port: status.port,
        name: status.name,
        readyState: this.getReadyStateText(status.readyState),
        collections: status.collections,
        ping: ping,
        stats: stats,
        timestamp: new Date().toISOString()
      }
    };
  }

  // Convert mongoose ready state number to text
  getReadyStateText(state) {
    const states = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };
    return states[state] || 'unknown';
  }
}

// Create and export singleton instance
const dbConfig = new DatabaseConfig();

module.exports = dbConfig; 