/**
 * Expense Categorization Configuration
 * Defines categories, merchant patterns, and classification rules for AI-powered categorization
 */

const EXPENSE_CATEGORIES = {
  // Food & Dining
  groceries: {
    name: 'Groceries',
    description: 'Supermarkets, grocery stores, and food purchases',
    keywords: ['grocery', 'supermarket', 'market', 'food', 'produce', 'deli', 'bakery'],
    merchantPatterns: [
      /walmart/i, /kroger/i, /safeway/i, /whole\s*foods/i, /trader\s*joe/i,
      /costco/i, /target/i, /aldi/i, /publix/i, /wegmans/i, /giant/i,
      /food\s*lion/i, /harris\s*teeter/i, /iga/i, /piggly\s*wiggly/i
    ],
    itemPatterns: [
      /bread/i, /milk/i, /eggs/i, /cheese/i, /meat/i, /chicken/i, /beef/i,
      /vegetables/i, /fruits/i, /cereal/i, /pasta/i, /rice/i, /flour/i
    ]
  },
  
  dining: {
    name: 'Dining Out',
    description: 'Restaurants, cafes, takeout, and food delivery',
    keywords: ['restaurant', 'cafe', 'diner', 'bistro', 'grill', 'pizza', 'delivery'],
    merchantPatterns: [
      /mcdonald/i, /burger\s*king/i, /subway/i, /kfc/i, /taco\s*bell/i,
      /domino/i, /pizza\s*hut/i, /starbucks/i, /dunkin/i, /chipotle/i,
      /panera/i, /olive\s*garden/i, /applebee/i, /chili/i, /outback/i,
      /uber\s*eats/i, /doordash/i, /grubhub/i, /postmates/i
    ],
    itemPatterns: [
      /burger/i, /fries/i, /pizza/i, /sandwich/i, /salad/i, /soup/i,
      /coffee/i, /tea/i, /soda/i, /dessert/i, /appetizer/i
    ]
  },

  // Transportation
  transport: {
    name: 'Transportation',
    description: 'Public transit, rideshare, parking, and transportation costs',
    keywords: ['transport', 'transit', 'subway', 'bus', 'train', 'uber', 'lyft', 'taxi'],
    merchantPatterns: [
      /uber/i, /lyft/i, /taxi/i, /metro/i, /transit/i, /mta/i, /bart/i,
      /parking/i, /parkwhiz/i, /spothero/i, /airport/i
    ],
    itemPatterns: [
      /fare/i, /ride/i, /trip/i, /parking/i, /toll/i, /ticket/i
    ]
  },

  fuel: {
    name: 'Fuel & Gas',
    description: 'Gas stations and vehicle fuel',
    keywords: ['gas', 'fuel', 'gasoline', 'diesel', 'station'],
    merchantPatterns: [
      /shell/i, /exxon/i, /mobil/i, /chevron/i, /bp/i, /sunoco/i,
      /texaco/i, /marathon/i, /citgo/i, /valero/i, /speedway/i,
      /wawa/i, /sheetz/i, /7\-eleven/i
    ],
    itemPatterns: [
      /gas/i, /gasoline/i, /diesel/i, /fuel/i, /unleaded/i, /premium/i
    ]
  },

  // Shopping & Retail
  shopping: {
    name: 'Shopping',
    description: 'Retail purchases, clothing, electronics, and general merchandise',
    keywords: ['retail', 'store', 'shop', 'mall', 'clothing', 'electronics'],
    merchantPatterns: [
      /amazon/i, /ebay/i, /target/i, /walmart/i, /best\s*buy/i, /macy/i,
      /nordstrom/i, /gap/i, /old\s*navy/i, /h&m/i, /zara/i, /nike/i,
      /adidas/i, /apple\s*store/i, /microsoft/i, /home\s*depot/i, /lowe/i
    ],
    itemPatterns: [
      /shirt/i, /pants/i, /shoes/i, /jacket/i, /dress/i, /electronics/i,
      /phone/i, /computer/i, /laptop/i, /tablet/i, /accessories/i
    ]
  },

  // Entertainment
  entertainment: {
    name: 'Entertainment',
    description: 'Movies, streaming, games, events, and recreational activities',
    keywords: ['movie', 'cinema', 'theater', 'streaming', 'game', 'concert', 'event'],
    merchantPatterns: [
      /netflix/i, /spotify/i, /disney/i, /hulu/i, /amazon\s*prime/i,
      /youtube/i, /steam/i, /xbox/i, /playstation/i, /nintendo/i,
      /amc/i, /regal/i, /cinemark/i, /fandango/i, /ticketmaster/i
    ],
    itemPatterns: [
      /movie/i, /ticket/i, /subscription/i, /game/i, /concert/i, /show/i,
      /streaming/i, /music/i, /video/i
    ]
  },

  // Utilities & Services
  utilities: {
    name: 'Utilities',
    description: 'Electric, gas, water, internet, and utility bills',
    keywords: ['electric', 'electricity', 'gas', 'water', 'internet', 'phone', 'utility'],
    merchantPatterns: [
      /electric/i, /power/i, /gas\s*company/i, /water/i, /sewer/i,
      /internet/i, /comcast/i, /verizon/i, /at&t/i, /spectrum/i,
      /xfinity/i, /directv/i, /dish/i
    ],
    itemPatterns: [
      /electricity/i, /gas\s*bill/i, /water\s*bill/i, /internet/i,
      /phone\s*bill/i, /cable/i, /utility/i
    ]
  },

  // Health & Medical
  healthcare: {
    name: 'Healthcare',
    description: 'Medical expenses, pharmacy, dental, and health services',
    keywords: ['medical', 'doctor', 'hospital', 'pharmacy', 'dental', 'health'],
    merchantPatterns: [
      /cvs/i, /walgreens/i, /rite\s*aid/i, /pharmacy/i, /medical/i,
      /hospital/i, /clinic/i, /dental/i, /doctor/i, /dentist/i
    ],
    itemPatterns: [
      /medicine/i, /prescription/i, /vitamins/i, /supplement/i,
      /medical/i, /dental/i, /checkup/i, /consultation/i
    ]
  },

  // Education
  education: {
    name: 'Education',
    description: 'Tuition, books, courses, and educational expenses',
    keywords: ['education', 'school', 'university', 'course', 'book', 'tuition'],
    merchantPatterns: [
      /university/i, /college/i, /school/i, /academy/i, /institute/i,
      /udemy/i, /coursera/i, /khan\s*academy/i, /skillshare/i
    ],
    itemPatterns: [
      /tuition/i, /book/i, /textbook/i, /course/i, /class/i, /workshop/i,
      /certification/i, /training/i
    ]
  },

  // Travel
  travel: {
    name: 'Travel',
    description: 'Hotels, flights, car rentals, and travel-related expenses',
    keywords: ['hotel', 'flight', 'airline', 'travel', 'vacation', 'trip'],
    merchantPatterns: [
      /hotel/i, /motel/i, /inn/i, /resort/i, /airline/i, /airport/i,
      /expedia/i, /booking/i, /airbnb/i, /hotels\.com/i, /priceline/i,
      /kayak/i, /hertz/i, /enterprise/i, /budget/i, /avis/i
    ],
    itemPatterns: [
      /flight/i, /hotel/i, /rental/i, /vacation/i, /trip/i, /booking/i,
      /accommodation/i, /baggage/i
    ]
  },

  // Business
  business: {
    name: 'Business',
    description: 'Business expenses, office supplies, and professional services',
    keywords: ['business', 'office', 'professional', 'service', 'supplies'],
    merchantPatterns: [
      /office\s*depot/i, /staples/i, /fedex/i, /ups/i, /usps/i,
      /business/i, /professional/i, /consulting/i, /legal/i
    ],
    itemPatterns: [
      /supplies/i, /printing/i, /shipping/i, /postage/i, /consultation/i,
      /service/i, /software/i, /subscription/i
    ]
  },

  // Personal Care
  personal: {
    name: 'Personal Care',
    description: 'Personal care items, grooming, and wellness',
    keywords: ['personal', 'care', 'beauty', 'grooming', 'wellness', 'salon'],
    merchantPatterns: [
      /salon/i, /spa/i, /barbershop/i, /beauty/i, /cosmetics/i,
      /sephora/i, /ulta/i, /bath\s*body/i
    ],
    itemPatterns: [
      /shampoo/i, /soap/i, /toothpaste/i, /cosmetics/i, /haircut/i,
      /massage/i, /facial/i, /manicure/i, /pedicure/i
    ]
  },

  // Other/Miscellaneous
  other: {
    name: 'Other',
    description: 'Miscellaneous expenses that don\'t fit other categories',
    keywords: ['other', 'misc', 'miscellaneous', 'various'],
    merchantPatterns: [],
    itemPatterns: []
  }
};

// Classification rules and weights
const CLASSIFICATION_RULES = {
  // Confidence scoring weights
  weights: {
    merchantMatch: 0.4,      // 40% weight for merchant name matching
    itemMatch: 0.3,          // 30% weight for item matching
    amountPattern: 0.2,      // 20% weight for amount patterns
    contextMatch: 0.1        // 10% weight for contextual clues
  },

  // Amount-based hints for certain categories
  amountPatterns: {
    utilities: {
      typical: { min: 30, max: 300 },
      confidence: 0.1
    },
    fuel: {
      typical: { min: 20, max: 100 },
      confidence: 0.1
    },
    groceries: {
      typical: { min: 10, max: 200 },
      confidence: 0.05
    },
    dining: {
      typical: { min: 5, max: 100 },
      confidence: 0.05
    }
  },

  // Minimum confidence thresholds
  confidenceThresholds: {
    high: 0.8,      // High confidence - auto-categorize
    medium: 0.6,    // Medium confidence - suggest to user
    low: 0.4        // Low confidence - requires manual review
  },

  // Fallback rules for edge cases
  fallbackRules: {
    highAmount: 500,        // Amounts over this trigger manual review
    unknownMerchant: 0.3,   // Default confidence for unknown merchants
    defaultCategory: 'other'
  }
};

// Helper functions for categorization
const CATEGORIZATION_HELPERS = {
  /**
   * Normalize text for matching (lowercase, remove special chars)
   */
  normalizeText: (text) => {
    if (!text) return '';
    return text.toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  /**
   * Calculate pattern match score
   */
  calculatePatternScore: (text, patterns) => {
    if (!text || !patterns || patterns.length === 0) return 0;
    
    const normalizedText = CATEGORIZATION_HELPERS.normalizeText(text);
    let maxScore = 0;
    
    for (const pattern of patterns) {
      if (pattern.test(normalizedText)) {
        maxScore = Math.max(maxScore, 1);
      }
    }
    
    return maxScore;
  },

  /**
   * Calculate keyword match score
   */
  calculateKeywordScore: (text, keywords) => {
    if (!text || !keywords || keywords.length === 0) return 0;
    
    const normalizedText = CATEGORIZATION_HELPERS.normalizeText(text);
    const words = normalizedText.split(/\s+/);
    let matches = 0;
    
    for (const keyword of keywords) {
      if (words.some(word => word.includes(keyword.toLowerCase()))) {
        matches++;
      }
    }
    
    return Math.min(matches / keywords.length, 1);
  },

  /**
   * Check if amount fits typical pattern for category
   */
  checkAmountPattern: (amount, category) => {
    const pattern = CLASSIFICATION_RULES.amountPatterns[category];
    if (!pattern) return 0;
    
    if (amount >= pattern.typical.min && amount <= pattern.typical.max) {
      return pattern.confidence;
    }
    
    return 0;
  }
};

module.exports = {
  EXPENSE_CATEGORIES,
  CLASSIFICATION_RULES,
  CATEGORIZATION_HELPERS
};