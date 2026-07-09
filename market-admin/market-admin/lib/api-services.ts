import { apiClient as _internalApiClient } from './axios';
export const apiClient = _internalApiClient;
import { toast } from '@/hooks/use-toast';

// Types
export interface Product {
  _id?: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  unit: string;
  images: string[];
}

export enum IndustryEnum {
  ALL = 'all',
  CHEMICALS = 'chemicals',
  PHARMACEUTICALS = 'pharmaceuticals & healthcare',
  OIL_GAS = 'oil & gas',
  ELECTRONICS = 'electronics & semiconductors',
  DEFENSE = 'defense & military',
  ENERGY = 'energy & renewables',
  CONSUMER_GOODS = 'consumer goods',
  OTHERS = 'others',
}

export enum WorkEnum {
  ALL = 'all',
  PACKAGING = 'packaging',
  DECANTING = 'decanting',
  TRANSPORT = 'transport',
  WAREHOUSING = 'warehousing',
  TRAINING = 'training',
}

export interface Project {
  _id?: string;
  title: string;
  image: string;
  content: string;
  description: string;
  industry: IndustryEnum;
  work: WorkEnum;
}

export interface UserRequest {
  _id?: string;
  name: string;
  companyName: string;
  email: string;
  phone: string;
  location: string;
  request: string;
  safetyDataSheet: string;
  packingList: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Blog {
  _id?: string;
  title: string;
  link: string;
  tag: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: {
    data: T[];
    total: number;
    page: number;
    totalPages: number;
  };
}

// Product API Services
// Product API Services
export const productService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<PaginatedResponse<Product>> => {
    console.log('🚀 ~ params:', params);
    try {
      const response = await apiClient.get('admin/products', { params });
      toast({
        title: 'Success',
        description: 'Products loaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id: string): Promise<ApiResponse<Product>> => {
    try {
      const response = await apiClient.get(`/admin/products/${id}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  create: async (
    productData: Omit<Product, 'id'>,
  ): Promise<ApiResponse<Product>> => {
    try {
      const response = await apiClient.post('/admin/products', productData);
      toast({
        title: 'Success',
        description: 'Product created successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  update: async (
    id: string,
    productData: Partial<Product>,
  ): Promise<ApiResponse<Product>> => {
    try {
      const response = await apiClient.put(`/admin/products/${id}`, productData);
      toast({
        title: 'Success',
        description: 'Product updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  // ✅ THÊM HÀM NÀY: chỉ cập nhật tồn kho (thực chất vẫn gọi update)
  setStock: async (
    id: string,
    data: { stock: number },
  ): Promise<ApiResponse<Product>> => {
    try {
      const response = await apiClient.put(`/admin/products/${id}`, {
        stock: data.stock,
      });
      toast({
        title: 'Success',
        description: 'Stock updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    try {
      const response = await apiClient.delete(`/admin/products/${id}`);
      toast({
        title: 'Success',
        description: 'Product deleted successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  uploadExcel: async (file: File): Promise<ApiResponse<any>> => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await apiClient.post('/admin/products/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      toast({
        title: 'Success',
        description: 'Excel file imported successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  deleteAll: async (): Promise<ApiResponse<{ deletedCount: number }>> => {
    try {
      const response = await apiClient.delete(`/admin/products`);
      toast({
        title: "Thành công",
        description: "Đã xóa tất cả sản phẩm",
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export const projectService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    industry?: string;
  }): Promise<PaginatedResponse<Project>> => {
    try {
      const response = await apiClient.get('/projects', { params });
      toast({
        title: 'Success',
        description: 'Projects loaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id: string): Promise<ApiResponse<Project>> => {
    try {
      const response = await apiClient.get(`/projects/${id}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  create: async (
    projectData: Omit<Project, 'id'>,
  ): Promise<ApiResponse<Project>> => {
    try {
      const response = await apiClient.post('/projects', projectData);
      toast({
        title: 'Success',
        description: 'Project created successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  update: async (
    id: string,
    projectData: Partial<Project>,
  ): Promise<ApiResponse<Project>> => {
    try {
      const response = await apiClient.put(`/projects/${id}`, projectData);
      toast({
        title: 'Success',
        description: 'Project updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    try {
      const response = await apiClient.delete(`/projects/${id}`);
      toast({
        title: 'Success',
        description: 'Project deleted successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export const userRequestService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    industry?: string;
  }): Promise<PaginatedResponse<UserRequest>> => {
    try {
      const response = await apiClient.get('/user-requests', { params });
      toast({
        title: 'Success',
        description: 'User requests loaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
  exportXlsx: async (): Promise<Blob> => {
    try {
      const response = await apiClient.get('/user-requests/export', {
        responseType: 'blob',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

// Blog API Services
export const blogService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    tag?: string;
  }): Promise<PaginatedResponse<Blog>> => {
    try {
      const response = await apiClient.get('/blogs', { params });
      toast({
        title: 'Success',
        description: 'Blogs loaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id: string): Promise<ApiResponse<Blog>> => {
    try {
      const response = await apiClient.get(`/blogs/${id}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  create: async (
    blogData: Omit<Blog, '_id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ApiResponse<Blog>> => {
    try {
      const response = await apiClient.post('/blogs', blogData);
      toast({
        title: 'Success',
        description: 'Blog created successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  update: async (
    id: string,
    blogData: Partial<Blog>,
  ): Promise<ApiResponse<Blog>> => {
    try {
      const response = await apiClient.put(`/blogs/${id}`, blogData);
      toast({
        title: 'Success',
        description: 'Blog updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    try {
      const response = await apiClient.delete(`/blogs/${id}`);
      toast({
        title: 'Success',
        description: 'Blog deleted successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export interface User {
  _id?: string;
  name: string;
  email: string;
  password?: string;
  role: 'admin' | 'user';
}

export const userService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<PaginatedResponse<User>> => {
    try {
      const response = await apiClient.get('admin/users', { params });
      toast({
        title: 'Success',
        description: 'Users loaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id: string): Promise<ApiResponse<User>> => {
    try {
      const response = await apiClient.get(`/admin/users/${id}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  create: async (userData: Omit<User, '_id'>): Promise<ApiResponse<User>> => {
    try {
      const response = await apiClient.post('/admin/users', userData);
      toast({
        title: 'Success',
        description: 'User created successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  update: async (
    id: string,
    userData: Partial<Omit<User, '_id'>>,
  ): Promise<ApiResponse<User>> => {
    try {
      const response = await apiClient.put(`/admin/users/${id}`, userData);
      toast({
        title: 'Success',
        description: 'User updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    try {
      const response = await apiClient.delete(`/admin/users/${id}`);
      toast({
        title: 'Success',
        description: 'User deleted successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export interface OrderItem {
  productId: string | Product;
  quantity: number;
  price: number;
  total: number;
}

export interface Order {
  _id?: string;
  userId: string | User;
  items: OrderItem[];
  promotionId?: string | Promotion;
  discountAmount: number;
  subtotal: number;
  total: number;
  status: 'pending' | 'paid' | 'shipping' | 'completed' | 'cancelled';
  createdAt?: string;
  updatedAt?: string;
}

// Promotion type
export interface Promotion {
  _id?: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  quantity: number;
  active: boolean;
  startAt?: string;
  endAt?: string;
  userCondition?: string;
  adminCondition?: string;
  minOrderAmount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export const orderService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }) => {
    try {
      const response = await apiClient.get('/admin/orders', { params });
      toast({
        title: 'Success',
        description: 'Orders loaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id: string) => {
    try {
      const response = await apiClient.get(`/admin/orders/${id}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  updateStatus: async (id: string, data: Partial<Order>) => {
    try {
      const response = await apiClient.patch(`/admin/orders/${id}/status`, data);
      toast({
        title: 'Success',
        description: 'Order updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id: string) => {
    try {
      const response = await apiClient.delete(`/admin/orders/${id}`);
      toast({
        title: 'Success',
        description: 'Order deleted successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export const promotionService = {
  getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
    try {
      const response = await apiClient.get('/admin/promotions', { params });
      return response;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id: string) => {
    try {
      const response = await apiClient.get(`/admin/promotions/${id}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  create: async (data: Omit<Promotion, '_id' | 'active'>) => {
    try {
      const response = await apiClient.post('/admin/promotions', {
        ...data,
        active: true,
      });
      toast({
        title: 'Success',
        description: 'Promotion created successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  update: async (id: string, data: Partial<Omit<Promotion, 'active'>>) => {
    try {
      const response = await apiClient.put(`/admin/promotions/${id}`, data);
      toast({
        title: 'Success',
        description: 'Promotion updated successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id: string) => {
    try {
      const response = await apiClient.delete(`/admin/promotions/${id}`);
      toast({
        title: 'Success',
        description: 'Promotion deleted successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export const uploadService = {
  uploadFile: async (
    file: File,
    onProgress?: (progress: number) => void,
  ): Promise<ApiResponse<{ filename: string; originalname: string; path: string }>> => {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.upload('/upload', formData, onProgress);
      toast({
        title: 'Success',
        description: 'File uploaded successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  uploadFiles: async (
    files: File[],
    onProgress?: (progress: number) => void,
  ): Promise<ApiResponse<{ urls: string[]; fileNames: string[] }>> => {
    try {
      const formData = new FormData();
      files.forEach((file, index) => {
        formData.append(`files[${index}]`, file);
      });

      const response = await apiClient.upload('/upload/multiple', formData, onProgress);
      toast({
        title: 'Success',
        description: `${files.length} files uploaded successfully`,
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export const authService = {
  login: async (
    email: string,
    password: string,
  ): Promise<ApiResponse<{ user: any; accessToken: string }>> => {
    try {
      const response = await apiClient.post('/auth/local/login', {
        email,
        password,
      });
      toast({
        title: 'Welcome!',
        description: 'Login successful',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  logout: async (): Promise<ApiResponse<null>> => {
    try {
      const response = await apiClient.post('/auth/logout');
      toast({
        title: 'Goodbye!',
        description: 'Logged out successfully',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  refreshToken: async (): Promise<ApiResponse<{ token: string }>> => {
    try {
      const response = await apiClient.post('/auth/refresh');
      return response;
    } catch (error) {
      throw error;
    }
  },
};

export function isValidImageUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  return trimmed.startsWith("http://") || trimmed.startsWith("https://");
}

export const getImageUrl = (image: string): string => {
  if (!image) return '';
  const trimmed = image.trim();
  if (!trimmed) return '';
  if (isValidImageUrl(trimmed)) {
    return trimmed;
  }
  return `${process.env.NEXT_PUBLIC_API_URL}/uploads/${trimmed}`;
};

// ─── AI Admin Services ──────────────────────────────────────────────────────────

export interface AIAnalyticsResponse {
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  todayOrders: number;
  weekOrders: number;
  totalUsers: number;
  totalProducts: number;
  avgOrderValue: number;
  topCategories: Array<{ category: string; revenue: number; growth: number }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
  insights: string;
}

export interface AIInventoryResponse {
  totalProducts: number;
  outOfStock: number;
  lowStock: number;
  outOfStockProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
  lowStockProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
  slowMoving: Array<{ _id: string; name: string; category: string; stock: number; lastUpdated: Date }>;
  insights: string[];
  restockRecommendations: Array<{ name: string; quantity: number; reason: string }>;
  discountRecommendations: Array<{ name: string; reason: string; discountPercent: number }>;
  promoteRecommendations: Array<{ name: string; reason: string }>;
}

export interface AICustomerResponse {
  totalCustomers: number;
  newCustomersToday: number;
  topProducts: Array<{ name: string; sold: number; revenue: number }>;
  peakHours: number[];
  avgOrderValue: number;
  ordersByCategory: Record<string, number>;
  insights: string[];
  bundleRecommendations: string[];
  timeInsights: string[];
  strategyRecommendations: string[];
}

export interface AISalesPrediction {
  forecast: {
    predictedRevenue: { min: number; max: number; avg: number };
    confidenceScore: number;
    revenueTrend: 'up' | 'down' | 'stable';
    hotCategories: Array<{ category: string; reason: string; confidence: number }>;
    riskProducts: Array<{ productId: string; name: string; category: string; risk: string }>;
    recommendedActions: Array<{ priority: 'high' | 'medium' | 'low'; action: string; reason: string }>;
    trend7Days: Array<{ date: string; revenue: number; dayName: string }>;
    topSelling: Array<{ productId: string; name: string; category: string; sold: number; revenue: number }>;
  };
  businessInsights: Array<{ emoji: string; insight: string; category: string }>;
  promotionIdeas: Array<{ type: string; title: string; description: string; target: string }>;
  inventoryStrategy: Array<{ action: string; product: string; reason: string; urgency: string }>;
  marketingStrategy: string;
}

export interface AIProductAssist {
  description: string;
  tags: string[];
  suggestedCategory: string;
  comboSuggestions: string[];
}

export const aiAdminService = {
  getAnalytics: async (): Promise<AIAnalyticsResponse> => {
    const response = await apiClient.get('/ai-admin/analytics');
    return response;
  },

  getInventory: async (): Promise<AIInventoryResponse> => {
    const response = await apiClient.get('/ai-admin/inventory');
    return response;
  },

  getCustomers: async (): Promise<AICustomerResponse> => {
    const response = await apiClient.get('/ai-admin/customers');
    return response;
  },

  getPrediction: async (): Promise<AISalesPrediction> => {
    const response = await apiClient.get('/ai-admin/prediction');
    return response;
  },

  chat: async (question: string): Promise<{ reply: string }> => {
    const response = await apiClient.post('/ai-admin/chat', { question });
    return response;
  },

  assistProduct: async (payload: {
    name: string;
    category?: string;
    price?: number;
    unit?: string;
    description?: string;
  }): Promise<AIProductAssist> => {
    const response = await apiClient.post('/ai-admin/product-assist', payload);
    return response;
  },

  generateNotification: async (payload: {
    type: 'low_stock' | 'order_anomaly' | 'revenue_spike' | 'new_trend';
    data: Record<string, any>;
  }): Promise<{ title: string; content: string; level: string; action: string }> => {
    const response = await apiClient.post('/ai-admin/notification', payload);
    return response;
  },
};
