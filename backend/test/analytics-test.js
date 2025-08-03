/**
 * Analytics Service Test
 * Simple test to verify the AI Analytics Engine implementation
 * Run with: node backend/test/analytics-test.js
 */

const mongoose = require('mongoose');
const AnalyticsService = require('../services/analyticsService');
const Receipt = require('../models/Receipt');
const User = require('../models/User');

// Test configuration
const TEST_CONFIG = {
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/expense-tracker-test',
  TEST_USER_ID: null
};

/**
 * Create sample receipt data for testing
 */
function createSampleReceipts(userId) {
  const currentDate = new Date();
  const sampleReceipts = [];
  
  // Create receipts for the current month
  for (let i = 0; i < 15; i++) {
    const receiptDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), Math.floor(Math.random() * 28) + 1);
    
    const categories = ['groceries', 'dining', 'transport', 'entertainment', 'shopping'];
    const merchants = {
      groceries: ['Walmart', 'Target', 'Whole Foods', 'Kroger'],
      dining: ['McDonald\'s', 'Starbucks', 'Pizza Hut', 'Local Restaurant'],
      transport: ['Gas Station', 'Uber', 'Metro Transit', 'Airport Parking'],
      entertainment: ['Netflix', 'Movie Theater', 'Concert Venue', 'Gaming Store'],
      shopping: ['Amazon', 'Best Buy', 'Clothing Store', 'Hardware Store']
    };
    
    const category = categories[Math.floor(Math.random() * categories.length)];
    const merchantList = merchants[category];
    const merchant = merchantList[Math.floor(Math.random() * merchantList.length)];
    
    // Generate realistic amounts based on category
    let amount;
    switch (category) {
      case 'groceries':
        amount = Math.random() * 150 + 30; // $30-$180
        break;
      case 'dining':
        amount = Math.random() * 80 + 10; // $10-$90
        break;
      case 'transport':
        amount = Math.random() * 60 + 5; // $5-$65
        break;
      case 'entertainment':
        amount = Math.random() * 120 + 15; // $15-$135
        break;
      case 'shopping':
        amount = Math.random() * 200 + 25; // $25-$225
        break;
      default:
        amount = Math.random() * 100 + 10; // $10-$110
    }
    
    sampleReceipts.push({
      userId: userId,
      imageUrl: `/uploads/receipts/test-receipt-${i}.jpg`,
      merchantName: merchant,
      amount: Math.round(amount * 100) / 100,
      date: receiptDate,
      category: category,
      status: 'processed',
      extractedData: {
        merchantName: merchant,
        confidence: 0.85 + Math.random() * 0.1,
        rawText: `Receipt from ${merchant}...`
      }
    });
  }
  
  // Add a few anomaly receipts
  sampleReceipts.push({
    userId: userId,
    imageUrl: `/uploads/receipts/test-receipt-anomaly-1.jpg`,
    merchantName: 'Expensive Electronics Store',
    amount: 1299.99, // High amount anomaly
    date: new Date(currentDate.getFullYear(), currentDate.getMonth(), 15),
    category: 'shopping',
    status: 'processed',
    extractedData: {
      merchantName: 'Expensive Electronics Store',
      confidence: 0.92,
      rawText: 'Receipt from Expensive Electronics Store...'
    }
  });
  
  return sampleReceipts;
}

/**
 * Test the analytics service
 */
async function testAnalyticsService() {
  console.log('🔄 Starting Analytics Service Test...\n');
  
  try {
    // Connect to test database
    console.log('📡 Connecting to test database...');
    await mongoose.connect(TEST_CONFIG.MONGODB_URI);
    console.log('✅ Connected to database\n');
    
    // Create test user
    console.log('👤 Creating test user...');
    const testUser = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: 'hashedpassword123'
    });
    const savedUser = await testUser.save();
    TEST_CONFIG.TEST_USER_ID = savedUser._id;
    console.log(`✅ Created test user with ID: ${TEST_CONFIG.TEST_USER_ID}\n`);
    
    // Create sample receipts
    console.log('🧾 Creating sample receipts...');
    const sampleReceipts = createSampleReceipts(TEST_CONFIG.TEST_USER_ID);
    const savedReceipts = await Receipt.insertMany(sampleReceipts);
    console.log(`✅ Created ${savedReceipts.length} sample receipts\n`);
    
    // Initialize analytics service
    console.log('🤖 Initializing Analytics Service...');
    const analyticsService = new AnalyticsService();
    console.log('✅ Analytics Service initialized\n');
    
    // Test 1: Generate monthly analytics
    console.log('📊 Test 1: Generating monthly analytics...');
    const monthlyAnalytics = await analyticsService.generateMonthlyAnalytics(TEST_CONFIG.TEST_USER_ID);
    
    console.log('✅ Monthly Analytics Results:');
    console.log(`   Total Spending: $${monthlyAnalytics.totalSpending}`);
    console.log(`   Top Categories: ${Object.keys(monthlyAnalytics.categoryBreakdown)
      .filter(cat => monthlyAnalytics.categoryBreakdown[cat].amount > 0)
      .sort((a, b) => monthlyAnalytics.categoryBreakdown[b].amount - monthlyAnalytics.categoryBreakdown[a].amount)
      .slice(0, 3).join(', ')}`);
    console.log(`   Spending Trends: ${monthlyAnalytics.spendingTrends.length} trends detected`);
    console.log(`   Anomalies: ${monthlyAnalytics.anomalies.length} anomalies detected`);
    console.log(`   Insights: ${monthlyAnalytics.insights.length} insights generated`);
    console.log(`   Top Merchants: ${monthlyAnalytics.topMerchants.map(m => m.name).slice(0, 3).join(', ')}\n`);
    
    // Test 2: Test trend analysis
    console.log('📈 Test 2: Testing trend analysis...');
    const trends = monthlyAnalytics.spendingTrends;
    trends.forEach(trend => {
      console.log(`   ${trend.category}: ${trend.trend} by ${trend.percentage.toFixed(1)}% (confidence: ${(trend.confidence * 100).toFixed(1)}%)`);
    });
    console.log('');
    
    // Test 3: Test anomaly detection
    console.log('🔍 Test 3: Testing anomaly detection...');
    const anomalies = monthlyAnalytics.anomalies;
    anomalies.forEach(anomaly => {
      console.log(`   ${anomaly.type}: $${anomaly.amount} at ${anomaly.merchantName} (severity: ${anomaly.severity})`);
    });
    console.log('');
    
    // Test 4: Test insights generation
    console.log('💡 Test 4: Testing insights generation...');
    const insights = monthlyAnalytics.insights;
    insights.forEach((insight, index) => {
      console.log(`   ${index + 1}. [${insight.priority}] ${insight.message}`);
      if (insight.estimatedSavings > 0) {
        console.log(`      💰 Potential savings: $${insight.estimatedSavings}`);
      }
    });
    console.log('');
    
    // Test 5: Test monthly comparison
    console.log('🔄 Test 5: Testing monthly comparison...');
    const previousMonth = new Date();
    previousMonth.setMonth(previousMonth.getMonth() - 1);
    
    // Create some previous month data
    const previousMonthReceipts = createSampleReceipts(TEST_CONFIG.TEST_USER_ID)
      .map(receipt => ({
        ...receipt,
        date: new Date(previousMonth.getFullYear(), previousMonth.getMonth(), Math.floor(Math.random() * 28) + 1),
        amount: receipt.amount * (0.8 + Math.random() * 0.4) // Vary amounts
      }));
    
    await Receipt.insertMany(previousMonthReceipts);
    
    const comparison = await analyticsService.getMonthlyComparison(
      TEST_CONFIG.TEST_USER_ID, 
      new Date(), 
      previousMonth
    );
    
    console.log('✅ Monthly Comparison Results:');
    console.log(`   Total spending change: $${comparison.comparison.totalSpendingChange} (${comparison.comparison.totalSpendingChangePercentage.toFixed(1)}%)`);
    console.log(`   Significant changes: ${comparison.comparison.significantChanges.length} categories`);
    comparison.comparison.significantChanges.forEach(change => {
      console.log(`     ${change.category}: ${change.direction} by ${Math.abs(change.changePercentage).toFixed(1)}%`);
    });
    console.log('');
    
    console.log('🎉 All tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  } finally {
    // Cleanup
    console.log('\n🧹 Cleaning up test data...');
    try {
      if (TEST_CONFIG.TEST_USER_ID) {
        await Receipt.deleteMany({ userId: TEST_CONFIG.TEST_USER_ID });
        await User.findByIdAndDelete(TEST_CONFIG.TEST_USER_ID);
        console.log('✅ Test data cleaned up');
      }
    } catch (cleanupError) {
      console.error('⚠️ Cleanup warning:', cleanupError.message);
    }
    
    // Close database connection
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
    console.log('\n🏁 Test completed!');
  }
}

// Performance monitoring
const startTime = Date.now();
console.log('🚀 Analytics Service Test Started');
console.log('='.repeat(50));

testAnalyticsService().then(() => {
  const endTime = Date.now();
  const duration = (endTime - startTime) / 1000;
  console.log('='.repeat(50));
  console.log(`⏱️ Test completed in ${duration.toFixed(2)} seconds`);
}).catch(error => {
  console.error('💥 Unexpected test error:', error);
  process.exit(1);
});