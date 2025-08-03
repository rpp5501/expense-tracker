import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { 
  ApiResponse, 
  User, 
  Receipt, 
  ExpenseAnalytics, 
  LoginCredentials, 
  RegisterCredentials 
} from '../types';

class ApiService {
  private api: AxiosInstance;
  private baseURL: string;

  constructor() {
    this.baseURL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
    
    this.api = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error) => {
        console.error('❌ API Error:', {
          status: error.response?.status,
          message: error.response?.data?.message,
          url: error.config?.url,
          method: error.config?.method,
          data: error.response?.data
        });
        
        if (error.response?.status === 401) {
          // Token expired or invalid
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  // Authentication methods
  async login(credentials: LoginCredentials): Promise<ApiResponse<{ user: User; accessToken: string }>> {
    console.log('🔍 Login request:', { baseURL: this.baseURL, credentials });
    const response = await this.api.post('/auth/login', credentials);
    console.log('✅ Login response:', response.data);
    return response.data;
  }

  async register(credentials: RegisterCredentials): Promise<ApiResponse<{ user: User; accessToken: string }>> {
    const response = await this.api.post('/auth/register', credentials);
    return response.data;
  }

  async getCurrentUser(): Promise<ApiResponse<User>> {
    const response = await this.api.get('/auth/me');
    return response.data;
  }

  // Receipt methods
  async getReceipts(params?: {
    page?: number;
    limit?: number;
    category?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<ApiResponse<{ receipts: Receipt[]; total: number; page: number; pages: number }>> {
    const response = await this.api.get('/receipts', { params });
    return response.data;
  }

  async getReceipt(id: string): Promise<ApiResponse<Receipt>> {
    const response = await this.api.get(`/receipts/${id}`);
    return response.data;
  }

  async uploadReceipt(file: File, onProgress?: (progress: number) => void): Promise<ApiResponse<Receipt>> {
    const formData = new FormData();
    formData.append('receipt', file);

    const response = await this.api.post('/ocr/process', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    });
    return response.data;
  }



  async updateReceipt(id: string, data: Partial<Receipt>): Promise<ApiResponse<Receipt>> {
    const response = await this.api.put(`/receipts/${id}`, data);
    return response.data;
  }

  async deleteReceipt(id: string): Promise<ApiResponse<{ message: string }>> {
    const response = await this.api.delete(`/receipts/${id}`);
    return response.data;
  }

  // Analytics methods
  async getAnalytics(params?: {
    dateFrom?: string;
    dateTo?: string;
    category?: string;
  }): Promise<ApiResponse<ExpenseAnalytics>> {
    const response = await this.api.get('/analytics', { params });
    return response.data;
  }

  async getCategories(): Promise<ApiResponse<string[]>> {
    const response = await this.api.get('/receipts/categories');
    return response.data;
  }

  // Health check
  async healthCheck(): Promise<ApiResponse<{ status: string; timestamp: string }>> {
    const response = await this.api.get('/health');
    return response.data;
  }
}

// Create and export a singleton instance
export const apiService = new ApiService();
export default apiService;