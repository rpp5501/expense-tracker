// User types
export interface User {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
  preferences?: {
    defaultCategories?: string[];
    currency?: string;
    theme?: 'light' | 'dark';
  };
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

// Receipt types
export interface Receipt {
  _id: string;
  userId: string;
  imageUrl?: string;
  merchant: string;
  date: string;
  amount: number;
  items: ReceiptItem[];
  category: string;
  confidence: number;
  status: 'pending' | 'validated' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptItem {
  name: string;
  quantity: number;
  price: number;
  total: number;
}

// Analytics types
export interface ExpenseAnalytics {
  totalExpenses: number;
  monthlyTotal: number;
  categoryBreakdown: CategoryExpense[];
  monthlyTrends: MonthlyTrend[];
  topMerchants: MerchantExpense[];
}

export interface CategoryExpense {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface MonthlyTrend {
  month: string;
  year: number;
  amount: number;
  count: number;
}

export interface MerchantExpense {
  merchant: string;
  amount: number;
  count: number;
}

// API types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

// Component props types
export interface DashboardFilters {
  dateFrom?: string;
  dateTo?: string;
  category?: string;
  merchant?: string;
  status?: Receipt['status'];
}

export interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string | string[];
    borderWidth?: number;
  }[];
}

// Upload types
export interface UploadProgress {
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  message?: string;
}

// Error types
export interface ApiError {
  message: string;
  code?: string;
  field?: string;
}