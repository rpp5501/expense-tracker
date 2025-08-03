const axios = require('axios');

class LlamaAPIClient {
  constructor() {
    // Use Meta's official API endpoint for Llama 4
    let url = process.env.LLAMA_API_URL || 'https://api.meta.ai/v1';
    
    // If the URL already contains /chat/completions, strip it for baseURL
    if (url.includes('/chat/completions')) {
      this.baseURL = url.replace('/chat/completions', '');
      this.endpoint = '/chat/completions';
    } else {
      this.baseURL = url;
      this.endpoint = '/chat/completions';
    }
    
    this.apiKey = process.env.LLAMA_API_KEY;
    this.model = process.env.LLAMA_MODEL || 'llama-4-vision'; // Updated to Llama 4 vision model
    this.timeout = parseInt(process.env.LLAMA_TIMEOUT) || 30000; // 30 seconds
    this.maxRetries = parseInt(process.env.LLAMA_MAX_RETRIES) || 3;
    
    // Log configuration status
    console.log('🤖 OCR Configuration:');
    console.log(`   Mode: REAL API`);
    console.log(`   API Key: ${this.apiKey ? 'SET' : 'NOT SET'}`);
    console.log(`   Base URL: ${this.baseURL}`);
    console.log(`   Model: ${this.model}`);
    
    if (!this.apiKey) {
      throw new Error('LLAMA_API_KEY environment variable is required');
    }

    // Create axios instance with default configuration
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: this.timeout,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'ExpenseTracker-OCR/2.0.0'
      }
    });

    // Add request interceptor for logging (development only)
    if (process.env.NODE_ENV === 'development') {
      this.client.interceptors.request.use(
        (config) => {
          console.log(`🤖 Llama API Request: ${config.method?.toUpperCase()} ${config.url}`);
          return config;
        },
        (error) => {
          console.error('🤖 Llama API Request Error:', error);
          return Promise.reject(error);
        }
      );
    }

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => {
        if (process.env.NODE_ENV === 'development') {
          console.log(`🤖 Llama API Response: ${response.status} ${response.statusText}`);
        }
        return response;
      },
      (error) => {
        console.error('🤖 Llama API Response Error:', error.response?.status, error.response?.statusText);
        return Promise.reject(this.handleAPIError(error));
      }
    );
  }

  /**
   * Handle API errors and provide meaningful error messages
   */
  handleAPIError(error) {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      
      switch (status) {
        case 401:
          return new Error('Invalid Llama API key. Please check your LLAMA_API_KEY environment variable.');
        case 429:
          return new Error('Llama API rate limit exceeded. Please try again later.');
        case 500:
          return new Error('Llama API server error. Please try again later.');
        case 503:
          return new Error('Llama API service unavailable. Please try again later.');
        default:
          return new Error(`Llama API error: ${data?.error?.message || 'Unknown error'}`);
      }
    } else if (error.request) {
      // Network error
      return new Error('Unable to connect to Llama API. Please check your internet connection.');
    } else {
      // Other error
      return new Error(`Llama API client error: ${error.message}`);
    }
  }

  /**
   * Make a chat completion request to Llama API
   */
  async chatCompletion(messages, options = {}) {
    const retryCount = options.retryCount || 0;
    
    try {
      const response = await this.client.post(this.endpoint, {
        model: this.model,
        messages: messages.map(msg => {
          // If the message content is an array with image data, format it properly
          if (Array.isArray(msg.content)) {
            return {
              ...msg,
              content: msg.content.map(content => {
                if (content.type === 'image') {
                  return {
                    type: 'image_url',
                    image_url: {
                      url: `data:image/jpeg;base64,${content.image}`,
                      detail: 'high'
                    }
                  };
                }
                return content;
              })
            };
          }
          return msg;
        }),
        max_tokens: options.max_tokens || 2048,
        temperature: options.temperature || 0.1,
        top_p: options.top_p || 0.9
      });

      return response.data;
    } catch (error) {
      if (retryCount < this.maxRetries && this.shouldRetry(error)) {
        console.warn(`Retrying chat completion (attempt ${retryCount + 1}/${this.maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
        return this.chatCompletion(messages, { ...options, retryCount: retryCount + 1 });
      }
      throw this.handleAPIError(error);
    }
  }

  /**
   * Extract data from receipt image using structured prompts
   */
  async extractReceiptData(imageData, extractionType = 'full') {
    const prompt = this.getExtractionPrompt(extractionType);
    
    const messages = [
      {
        role: 'system',
        content: prompt.system
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: prompt.user
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/jpeg;base64,${imageData}`
            }
          }
        ]
      }
    ];

    const response = await this.chatCompletion(messages, {
      maxTokens: 1500,
      temperature: 0.05 // Very low for consistent JSON output
    });

    return this.parseExtractionResponse(response);
  }

  /**
   * Get structured prompts for different extraction types
   */
  getExtractionPrompt(type) {
    const prompts = {
      full: {
        system: `You are Llama 4, a state-of-the-art multimodal vision model specialized in extracting structured information from receipt images.

Your task is to analyze receipt images and extract detailed information with high accuracy.

CRITICAL REQUIREMENTS:
1. Return ONLY valid JSON - no explanations or additional text
2. Use null for missing or unclear information
3. Extract numeric values only (remove currency symbols)
4. Use YYYY-MM-DD format for dates
5. Use HH:MM format for times (24-hour)
6. If uncertain about a value, use null
7. Focus on accurate text recognition and structured data

Required JSON structure:
{
  "merchant": {
    "name": "string or null",
    "address": "string or null",
    "phone": "string or null"
  },
  "transaction": {
    "date": "YYYY-MM-DD or null",
    "time": "HH:MM or null",
    "total": "number or null",
    "subtotal": "number or null",
    "tax": "number or null",
    "currency": "string or null"
  },
  "items": [
    {
      "name": "string",
      "quantity": "number or null",
      "unit_price": "number or null",
      "total_price": "number or null"
    }
  ],
  "confidence": "number between 0-1"
}`,
        user: `Extract structured information from this receipt image. Return only the requested JSON data.`
      },
      quick: {
        system: `You are Llama 4, a multimodal vision model specialized in quick receipt data extraction.

Return ONLY valid JSON with basic receipt information:
{
  "merchant": {
    "name": "string or null"
  },
  "transaction": {
    "date": "YYYY-MM-DD or null",
    "total": "number or null"
  },
  "confidence": "number between 0-1"
}`,
        user: `Quickly extract the merchant name, date, and total amount from this receipt image. Return only the JSON data.`
      }
    };

    return prompts[type] || prompts.quick;
  }

  /**
   * Parse and validate the extraction response
   */
  parseExtractionResponse(response) {
    try {
      const content = response.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('No content in Llama API response');
      }

      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const extractedData = JSON.parse(jsonMatch[0]);
      
      // Add metadata
      extractedData.extracted_at = new Date().toISOString();
      extractedData.model_used = response.model || this.model;
      extractedData.usage = response.usage;

      return extractedData;
    } catch (error) {
      throw new Error(`Failed to parse extraction response: ${error.message}`);
    }
  }

  /**
   * Check API health
   */
  async healthCheck() {
    try {
      const response = await this.chatCompletion([
        { role: 'user', content: 'Hello, respond with "OK" if you are working properly.' }
      ], { maxTokens: 10 });
      
      return {
        status: 'healthy',
        model: this.model,
        response: response.choices?.[0]?.message?.content?.trim()
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }
}

module.exports = LlamaAPIClient;