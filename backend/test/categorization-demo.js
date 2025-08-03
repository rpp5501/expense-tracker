/**
 * AI-Powered Expense Categorization Demo
 * Demonstrates the functionality of the categorization system
 */

const CategorizationService = require('../services/categorizationService');

// Sample receipt data for testing
const sampleReceipts = [
  {
    id: 'test-1',
    merchantName: 'Walmart Supercenter',
    amount: 87.52,
    date: new Date('2024-01-15T14:30:00Z'),
    extractedData: {
      items: [
        { name: 'Bread', price: 2.99 },
        { name: 'Milk', price: 3.49 },
        { name: 'Eggs', price: 4.99 },
        { name: 'Chicken Breast', price: 12.99 }
      ],
      tax: 4.25,
      confidence: 0.9
    }
  },
  {
    id: 'test-2',
    merchantName: 'Shell Gas Station',
    amount: 45.67,
    date: new Date('2024-01-16T08:15:00Z'),
    extractedData: {
      items: [
        { name: 'Gasoline', price: 42.50 },
        { name: 'Coffee', price: 1.99 }
      ],
      tax: 1.18,
      confidence: 0.95
    }
  },
  {
    id: 'test-3',
    merchantName: 'Starbucks Coffee',
    amount: 12.75,
    date: new Date('2024-01-16T09:00:00Z'),
    extractedData: {
      items: [
        { name: 'Latte', price: 5.25 },
        { name: 'Croissant', price: 3.50 },
        { name: 'Coffee', price: 2.75 }
      ],
      tip: 1.25,
      confidence: 0.88
    }
  },
  {
    id: 'test-4',
    merchantName: 'Amazon.com',
    amount: 156.99,
    date: new Date('2024-01-17T16:45:00Z'),
    extractedData: {
      items: [
        { name: 'Wireless Headphones', price: 89.99 },
        { name: 'Phone Case', price: 24.99 },
        { name: 'USB Cable', price: 15.99 }
      ],
      tax: 12.75,
      confidence: 0.92
    }
  }
];

async function demonstrateCategorization() {
  console.log('\n🤖 AI-Powered Expense Categorization Demo\n');
  console.log('=' * 50);

  const categorizationService = new CategorizationService();

  for (const receipt of sampleReceipts) {
    try {
      console.log(`\n📋 Processing Receipt: ${receipt.merchantName}`);
      console.log(`   Amount: $${receipt.amount}`);
      console.log(`   Items: ${receipt.extractedData.items.map(item => item.name).join(', ')}`);

      // Categorize the receipt
      const result = await categorizationService.categorizeExpense(receipt, {
        allowMediumConfidence: true
      });

      console.log(`\n✅ Categorization Result:`);
      console.log(`   Category: ${result.category}`);
      console.log(`   Confidence: ${result.confidence.percentage}% (${result.confidence.level})`);
      console.log(`   Recommendation: ${result.confidence.recommendations.action}`);
      
      if (result.appliedLearning) {
        console.log(`   Applied Learning: ${result.appliedLearning.type}`);
      }

      // Show top 3 suggestions
      const suggestions = Object.values(result.suggestions)
        .sort((a, b) => b.confidence.score - a.confidence.score)
        .slice(0, 3);

      console.log(`\n   Top Suggestions:`);
      suggestions.forEach((suggestion, index) => {
        console.log(`   ${index + 1}. ${suggestion.categoryName}: ${suggestion.confidence.percentage}%`);
      });

    } catch (error) {
      console.error(`❌ Error processing ${receipt.merchantName}: ${error.message}`);
    }

    console.log('\n' + '-'.repeat(50));
  }

  // Demonstrate learning from correction
  console.log('\n📚 Demonstrating Learning from User Correction\n');
  
  try {
    const testReceipt = sampleReceipts[0]; // Walmart receipt
    const userId = 'demo-user-123';
    
    // Simulate a user correction
    const learningResult = await categorizationService.learnFromCorrection(
      testReceipt,
      'other', // AI initially categorized as 'other'
      'groceries', // User corrected to 'groceries'
      userId
    );

    console.log(`✅ Learning Result:`);
    console.log(`   Success: ${learningResult.success}`);
    console.log(`   Patterns Created: ${learningResult.patternsCreated?.length || 0}`);
    console.log(`   Patterns Updated: ${learningResult.patternsUpdated?.length || 0}`);
    console.log(`   Learning Confidence: ${(learningResult.confidence * 100).toFixed(1)}%`);

    // Now categorize a similar receipt to see the learning effect
    console.log('\n🔄 Re-categorizing similar receipt after learning...');
    
    const similarReceipt = {
      ...testReceipt,
      id: 'test-similar',
      amount: 65.43
    };

    const newResult = await categorizationService.categorizeExpense(similarReceipt);
    
    console.log(`\n📈 Updated Categorization:`);
    console.log(`   Category: ${newResult.category}`);
    console.log(`   Confidence: ${newResult.confidence.percentage}% (${newResult.confidence.level})`);
    
    if (newResult.appliedLearning) {
      console.log(`   Applied Learning: ${newResult.appliedLearning.type}`);
      console.log(`   Learning Details: ${JSON.stringify(newResult.appliedLearning, null, 2)}`);
    }

  } catch (error) {
    console.error(`❌ Learning demonstration failed: ${error.message}`);
  }

  console.log('\n🎉 Demo completed successfully!');
}

// Export for testing
module.exports = {
  demonstrateCategorization,
  sampleReceipts
};

// Run demo if this file is executed directly
if (require.main === module) {
  demonstrateCategorization().catch(console.error);
}