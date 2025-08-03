const mongoose = require('mongoose');
const dotenv = require('dotenv');
const dbConfig = require('../config/database');

// Load environment variables
dotenv.config();

// Import models
const User = require('../models/User');
const Receipt = require('../models/Receipt');
const Analytics = require('../models/Analytics');

class DatabaseSeeder {
  constructor() {
    this.users = [];
    this.receipts = [];
    this.analytics = [];
  }

  // Sample user data
  getUserSeedData() {
    return [
      {
        name: 'John Doe',
        email: 'john.doe@example.com',
        password: 'Password123!',
        preferences: {
          currency: 'USD',
          dateFormat: 'MM/DD/YYYY',
          theme: 'light'
        },
        isEmailVerified: true,
        lastLogin: new Date(),
        isActive: true
      },
      {
        name: 'Jane Smith',
        email: 'jane.smith@example.com',
        password: 'SecurePass456!',
        preferences: {
          currency: 'USD',
          dateFormat: 'DD/MM/YYYY',
          theme: 'dark'
        },
        isEmailVerified: true,
        lastLogin: new Date(Date.now() - 24 * 60 * 60 * 1000),
        isActive: true
      },
      {
        name: 'Mike Johnson',
        email: 'mike.johnson@example.com',
        password: 'MyPassword789!',
        preferences: {
          currency: 'EUR',
          dateFormat: 'YYYY-MM-DD',
          theme: 'auto'
        },
        isEmailVerified: false,
        lastLogin: null,
        isActive: true
      }
    ];
  }

  // Sample receipt data generator
  generateReceiptData(userId, count = 10) {
    const categories = ['groceries', 'transport', 'dining', 'entertainment', 'utilities', 'healthcare', 'shopping', 'fuel'];
    const merchants = [
      'Walmart', 'Target', 'Amazon', 'Starbucks', 'McDonald\'s', 'Shell', 
      'CVS Pharmacy', 'Home Depot', 'Best Buy', 'Uber', 'Netflix', 'Spotify'
    ];
    const statuses = ['pending', 'processing', 'processed', 'failed'];
    
    const receipts = [];
    
    for (let i = 0; i < count; i++) {
      const merchant = merchants[Math.floor(Math.random() * merchants.length)];
      const category = categories[Math.floor(Math.random() * categories.length)];
      const amount = Math.round((Math.random() * 200 + 5) * 100) / 100;
      const date = new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000);
      
      receipts.push({
        userId: userId,
        imageUrl: `https://example.com/receipts/receipt_${i + 1}.jpg`,
        extractedData: {
          rawText: `Receipt from ${merchant}\nDate: ${date.toDateString()}\nTotal: $${amount}`,
          merchantName: merchant,
          items: [
            {
              name: `Item ${i + 1}`,
              price: amount * 0.8,
              quantity: 1
            },
            {
              name: `Tax`,
              price: amount * 0.08,
              quantity: 1
            }
          ],
          subtotal: amount * 0.8,
          tax: amount * 0.08,
          tip: amount * 0.12,
          confidence: Math.random() * 0.3 + 0.7
        },
        category: category,
        amount: amount,
        merchantName: merchant,
        date: date,
        status: statuses[Math.floor(Math.random() * statuses.length)],
        manuallyEdited: Math.random() > 0.8,
        tags: category === 'dining' ? ['restaurant', 'food'] : [category],
        notes: Math.random() > 0.7 ? `Sample note for receipt ${i + 1}` : ''
      });
    }
    
    return receipts;
  }

  // Sample analytics data generator
  generateAnalyticsData(userId, receipts) {
    // Group receipts by month
    const monthlyData = {};
    
    receipts.forEach(receipt => {
      if (receipt.status !== 'processed') return;
      
      const monthKey = `${receipt.date.getFullYear()}-${receipt.date.getMonth()}`;
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = {
          month: new Date(receipt.date.getFullYear(), receipt.date.getMonth(), 1),
          receipts: []
        };
      }
      monthlyData[monthKey].receipts.push(receipt);
    });

    const analytics = [];
    
    Object.values(monthlyData).forEach(monthData => {
      const { month, receipts } = monthData;
      
      // Calculate category breakdown
      const categoryBreakdown = {};
      let totalSpending = 0;
      
      receipts.forEach(receipt => {
        if (!categoryBreakdown[receipt.category]) {
          categoryBreakdown[receipt.category] = {
            amount: 0,
            count: 0,
            percentage: 0
          };
        }
        categoryBreakdown[receipt.category].amount += receipt.amount;
        categoryBreakdown[receipt.category].count += 1;
        totalSpending += receipt.amount;
      });

      // Calculate percentages
      Object.keys(categoryBreakdown).forEach(category => {
        categoryBreakdown[category].percentage = 
          Math.round((categoryBreakdown[category].amount / totalSpending) * 100 * 100) / 100;
      });

      // Generate spending trends
      const spendingTrends = [
        {
          period: 'month',
          trend: Math.random() > 0.5 ? 'increasing' : 'decreasing',
          percentage: Math.round((Math.random() * 20 - 10) * 100) / 100,
          category: 'dining',
          confidence: Math.random() * 0.3 + 0.7
        }
      ];

      // Generate anomalies
      const anomalies = receipts
        .filter(r => r.amount > totalSpending / receipts.length * 2)
        .map(receipt => ({
          date: receipt.date,
          amount: receipt.amount,
          category: receipt.category,
          merchantName: receipt.merchantName,
          deviationScore: Math.random() * 2 + 1,
          type: 'high_amount',
          severity: receipt.amount > 100 ? 'high' : 'medium',
          description: `Unusually high ${receipt.category} expense at ${receipt.merchantName}`
        }));

      // Generate insights
      const insights = [
        {
          type: 'spending_pattern',
          message: `You spent ${Math.round(totalSpending)}$ this month, with most expenses in ${Object.keys(categoryBreakdown)[0]}`,
          priority: 'medium',
          actionable: true,
          category: Object.keys(categoryBreakdown)[0],
          estimatedSavings: Math.round(totalSpending * 0.1)
        }
      ];

      // Top merchants
      const merchantData = {};
      receipts.forEach(receipt => {
        if (!merchantData[receipt.merchantName]) {
          merchantData[receipt.merchantName] = {
            name: receipt.merchantName,
            totalAmount: 0,
            transactionCount: 0,
            category: receipt.category
          };
        }
        merchantData[receipt.merchantName].totalAmount += receipt.amount;
        merchantData[receipt.merchantName].transactionCount += 1;
      });

      const topMerchants = Object.values(merchantData)
        .sort((a, b) => b.totalAmount - a.totalAmount)
        .slice(0, 5);

      analytics.push({
        userId: userId,
        month: month,
        totalSpending: Math.round(totalSpending * 100) / 100,
        categoryBreakdown: categoryBreakdown,
        spendingTrends: spendingTrends,
        anomalies: anomalies,
        budgetComparison: {
          budgetAmount: Math.round(totalSpending * 1.2),
          actualAmount: Math.round(totalSpending * 100) / 100,
          variance: Math.round(totalSpending * 0.2),
          variancePercentage: 20,
          status: 'under_budget'
        },
        insights: insights,
        averageDailySpending: Math.round((totalSpending / 30) * 100) / 100,
        topMerchants: topMerchants
      });
    });

    return analytics;
  }

  // Clear existing data
  async clearDatabase() {
    try {
      console.log('🗑️ Clearing existing data...');
      await User.deleteMany({});
      await Receipt.deleteMany({});
      await Analytics.deleteMany({});
      console.log('✅ Database cleared successfully');
    } catch (error) {
      console.error('❌ Error clearing database:', error);
      throw error;
    }
  }

  // Seed users
  async seedUsers() {
    try {
      console.log('👥 Seeding users...');
      const userData = this.getUserSeedData();
      this.users = await User.create(userData);
      console.log(`✅ Created ${this.users.length} users`);
      return this.users;
    } catch (error) {
      console.error('❌ Error seeding users:', error);
      throw error;
    }
  }

  // Seed receipts
  async seedReceipts() {
    try {
      console.log('🧾 Seeding receipts...');
      
      for (const user of this.users) {
        const receiptData = this.generateReceiptData(user._id, 15);
        const userReceipts = await Receipt.create(receiptData);
        this.receipts.push(...userReceipts);
      }
      
      console.log(`✅ Created ${this.receipts.length} receipts`);
      return this.receipts;
    } catch (error) {
      console.error('❌ Error seeding receipts:', error);
      throw error;
    }
  }

  // Seed analytics
  async seedAnalytics() {
    try {
      console.log('📊 Seeding analytics...');
      
      for (const user of this.users) {
        const userReceipts = this.receipts.filter(r => r.userId.toString() === user._id.toString());
        const analyticsData = this.generateAnalyticsData(user._id, userReceipts);
        
        if (analyticsData.length > 0) {
          const userAnalytics = await Analytics.create(analyticsData);
          this.analytics.push(...userAnalytics);
        }
      }
      
      console.log(`✅ Created ${this.analytics.length} analytics records`);
      return this.analytics;
    } catch (error) {
      console.error('❌ Error seeding analytics:', error);
      throw error;
    }
  }

  // Run complete seeding process
  async seedAll(clearFirst = true) {
    try {
      console.log('🌱 Starting database seeding process...');
      
      if (clearFirst) {
        await this.clearDatabase();
      }
      
      await this.seedUsers();
      await this.seedReceipts();
      await this.seedAnalytics();
      
      console.log('🎉 Database seeding completed successfully!');
      console.log(`📊 Summary:`);
      console.log(`   Users: ${this.users.length}`);
      console.log(`   Receipts: ${this.receipts.length}`);
      console.log(`   Analytics: ${this.analytics.length}`);
      
    } catch (error) {
      console.error('💥 Database seeding failed:', error);
      throw error;
    }
  }

  // Get seeded data summary
  getSummary() {
    return {
      users: this.users.length,
      receipts: this.receipts.length,
      analytics: this.analytics.length,
      userEmails: this.users.map(u => u.email)
    };
  }
}

// Main execution function
async function main() {
  try {
    // Connect to database
    await dbConfig.connect(process.env.MONGODB_URI);
    
    // Create seeder instance
    const seeder = new DatabaseSeeder();
    
    // Get command line arguments
    const args = process.argv.slice(2);
    const shouldClear = !args.includes('--no-clear');
    
    // Run seeding
    await seeder.seedAll(shouldClear);
    
    // Show summary
    const summary = seeder.getSummary();
    console.log('\n📋 Seeding Summary:', summary);
    
    // Disconnect
    await dbConfig.disconnect('seeding completed');
    
  } catch (error) {
    console.error('💥 Seeding script failed:', error);
    process.exit(1);
  }
}

// Export seeder class for programmatic use
module.exports = DatabaseSeeder;

// Run if called directly
if (require.main === module) {
  main();
} 