import { TLoginForm } from "@/app/login";
import { TRegisterForm } from "@/app/register";
import { TStatus } from "@/screens";
import api from "./config-api";

export type TUser = {
  _id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  phone?: string;
  avatar?: string;
};

export type TLoginResponse = {
  data: {
    accessToken: string;
    user: TUser;
  };
  success: boolean;
};

export type TSocialAuthRequest = {
  provider: "google" | "facebook";
  mode: "login" | "register";
  token: string;
  phone?: string;
};

export type TProfileResponse = { success: boolean; data: TUser };

export type TProduct = {
  _id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  unit: string;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
  __v: 0;
  recommendationScore?: number;
  recommendationReason?: string;
};

export type TRecommendations = {
  personalized: boolean;
  categoryOrder: string[];
  topCategories: {
    category: string;
    purchaseQuantity: number;
    favoriteCount: number;
    globalPurchaseQuantity: number;
  }[];
  products: TProduct[];
};

export type TProductsResponse = {
  data: { data: TProduct[]; total: number; page: number; totalPages: number };
  success: boolean;
};

export type TCartsResponse = {
  success: boolean;
  data: {
    _id: string;
    userId: string;
    items: {
      productId: TProduct;
      quantity: number;
      _id: string;
      createdAt: Date;
      updatedAt: Date;
    }[];
    createdAt: Date;
    updatedAt: Date;
    __v: 0;
  };
};

export type TPromotion = {
  __v: 0;
  _id: string;
  active: boolean;
  code: string;
  createdAt: Date;
  discountType: "fixed" | "percent";
  discountValue: number;
  endAt?: Date;
  quantity: number;
  startAt?: Date;
  updatedAt: Date;
  minOrderAmount?: number;
  userCondition?: string;
  adminCondition?: string;
};

export type TOrder = {
  _id: string;
  userId: string;
  items: {
    productId: TProduct;
    quantity: number;
    price: number;
    total: number;
    _id: string;
    createdAt: Date;
    updatedAt: Date;
  }[];
  promotionId: string;
  discountAmount: number;
  subtotal: number;
  total: number;
  status: TStatus;
  address: string;
  phone: string;
  note: string;
  createdAt: Date;
  updatedAt: Date;
  __v: 0;
};

export type TOrderResponse = {
  success: boolean;
  data: TOrder[];
};

export type TOrderDetailResponse = {
  success: boolean;
  data: TOrder;
};

/** Chat API response and optional cart-only agent execution metadata. */
export type TShoppingCartAgentItem = {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  reason?: string;
};

export type TShoppingCartAgentResult = {
  type: "budget_meal";
  permission: "add_to_cart_only";
  status: "completed" | "partial" | "failed";
  budget: number;
  total: number;
  remaining: number;
  items: TShoppingCartAgentItem[];
  failedItems: {
    productId: string;
    productName: string;
    reason: string;
  }[];
};

export type TChatResponse = {
  reply: string;
  products: (TProduct & { lowStock?: boolean; cheapPrice?: boolean })[];
  agent?: TShoppingCartAgentResult;
  addToCart?: {
    productId: string;
    productName: string;
  };
};

// Forgot password response (backend đang trả { message: string })
export type TForgotPasswordResponse = {
  message: string;
};

export const REQUEST_API = {
  register: async (data: TRegisterForm) => {
    const res = await api.post("/auth/local/signup", data);
    return res.data;
  },

  login: async (data: TLoginForm) => {
    const res = await api.post<TLoginResponse>("/auth/local/login", data);
    return res.data;
  },

  socialAuth: async (data: TSocialAuthRequest) => {
    const res = await api.post<TLoginResponse>("/auth/social", data);
    return res.data;
  },

  // ✅ QUÊN MẬT KHẨU
  forgotPassword: async (data: { email: string }) => {
    const res = await api.post<TForgotPasswordResponse>(
      "/auth/forgot-password",
      data,
    );
    return res.data;
  },

  // ✅ LẤY DANH SÁCH SẢN PHẨM – luôn truyền page & limit lớn
  getProducts: async (search = ""): Promise<TProduct[]> => {
    try {
      const res = await api.get<TProductsResponse>("/users/products", {
        params: {
          search,
          page: 1,
          limit: 1000,
        },
      });
      return res.data.data.data; // TProduct[]
    } catch (error) {
      throw new Error(`error get products: ${error}`);
    }
  },

  getCarts: async () => {
    try {
      const res = await api.get<TCartsResponse>("/users/cart");
      return res.data.data; // cart object
    } catch (error) {
      throw new Error(`error get carts: ${error}`);
    }
  },

  addProductToCart: async (data: { productId: string; quantity: number }) => {
    try {
      const res = await api.post<TCartsResponse>("/users/cart", data);
      return res.data.data;
    } catch (error) {
      throw new Error(`error add cart: ${error}`);
    }
  },

  // ✅ UPDATE số lượng trong cart (GIẢM / TĂNG)
  updateCart: async (data: { productId: string; quantity: number }) => {
    try {
      // UsersController: @Patch('cart') body { productId, quantity }
      const res = await api.patch<TCartsResponse>("/users/cart", data);
      return res.data.data;
    } catch (error) {
      throw new Error(`error update cart: ${error}`);
    }
  },

  deleteCartItem: async (productId: string) => {
    try {
      const res = await api.delete<TCartsResponse>(`/users/cart/${productId}`);
      return res.data.data; // ✅ trả cart mới luôn cho dễ update UI
    } catch (error) {
      throw new Error(`error delete cart item: ${error}`);
    }
  },

  clearCart: async () => {
    try {
      const res = await api.delete<{ success: boolean }>("/users/cart");
      return res.data;
    } catch (error) {
      throw new Error(`error clear cart: ${error}`);
    }
  },

  // ✅ LẤY DANH SÁCH PROMOTION CHO APP – luôn trả mảng TPromotion[]
  getPromotion: async (): Promise<TPromotion[]> => {
    try {
      const res = await api.get<any>(`/users/promotions`);
      const raw = res.data;

      let list: TPromotion[] = [];
      if (Array.isArray(raw)) list = raw;
      else if (Array.isArray(raw?.data)) list = raw.data;
      else if (Array.isArray(raw?.result)) list = raw.result;

      return list;
    } catch (error) {
      throw new Error(`error get promotion: ${error}`);
    }
  },

  checkout: async (data: {
    promotionCode: string;
    note: string;
    address: string;
    phone: string;
    cartId: string;
  }) => {
    try {
      const res = await api.post(`/users/orders`, data);
      return res.data;
    } catch (error) {
      throw new Error(`error checkout cart: ${error}`);
    }
  },

  getOrders: async () => {
    try {
      const res = await api.get<TOrderResponse>(`/users/orders`);
      return res.data;
    } catch (error) {
      throw new Error(`error get order by status: ${error}`);
    }
  },

  getOrderById: async (orderId: string) => {
    try {
      const res = await api.get<TOrderDetailResponse>(
        `/users/orders/${orderId}`,
      );
      return res.data;
    } catch (error) {
      throw new Error(`error get order by status: ${error}`);
    }
  },

  /** Chat AI: supports model failover and budget-agent planning. */
  chat: async (
    message: string,
    language: "vi" | "en" = "vi",
  ): Promise<TChatResponse> => {
    const res = await api.post<any>(
      `/ai/chat`,
      { message, language },
      { timeout: 180000 },
    );
    const data = res.data;
    const payload = data?.data || data || {};
    return {
      reply: payload.reply || "",
      products: payload.products || [],
      agent: payload.agent,
      addToCart: payload.addToCart,
    };
  },

  getAccount: async () => {
    try {
      const res = await api.get<TProfileResponse>(`/auth/profile`);
      return res.data;
    } catch (error) {
      throw new Error(`error get account: ${error}`);
    }
  },

  // ✅ CẬP NHẬT PROFILE
  updateProfile: async (data: {
    name: string;
    phone?: string;
    avatar?: string;
  }) => {
    try {
      const res = await api.put<TProfileResponse>(`/auth/profile`, data);
      return res.data;
    } catch (error) {
      throw new Error(`error update profile: ${error}`);
    }
  },

  // ✅ CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
  updateOrderStatus: async (params: { orderId: string; status: TStatus }) => {
    try {
      const { orderId, status } = params;
      const res = await api.patch(`/admin/orders/${orderId}/status`, {
        status,
      });
      return res.data;
    } catch (error) {
      throw new Error(`error update order status: ${error}`);
    }
  },

  // ✅ LẤY QR CODE THANH TOÁN MB BANK
  getOrderStatus: async (orderId: string) => {
    try {
      const res = await api.get<any>(`/users/orders/${orderId}/status`);
      return res.data?.data ?? res.data;
    } catch (error) {
      throw new Error(`error get order status: ${error}`);
    }
  },

  getPaymentQR: async (orderId: string) => {
    try {
      const res = await api.get<any>(`/payment/qr/${orderId}`);
      return res.data.data.qrUrl;
    } catch (error) {
      throw new Error(`error get payment qr: ${error}`);
    }
  },

  // ✅ GỌI WEBHOOK GIẢ LẬP ĐỂ XÁC NHẬN ĐÃ NHẬN TIỀN
  sandboxWebhook: async (orderId: string) => {
    try {
      const res = await api.post(`/payment/sandbox-webhook`, { orderId });
      return res.data;
    } catch (error) {
      throw new Error(`error sandbox webhook: ${error}`);
    }
  },

  // HỦY ĐƠN HÀNG
  cancelOrder: async (orderId: string) => {
    try {
      const res = await api.patch(`/users/orders/${orderId}/cancel`);
      return res.data;
    } catch (error) {
      throw new Error(`error cancel order: ${error}`);
    }
  },

  // FAVORITES
  getRecommendations: async (limit = 100): Promise<TRecommendations> => {
    try {
      const res = await api.get<{ success: boolean; data: TRecommendations }>(
        `/favorites/recommendations`,
        { params: { limit } },
      );
      return res.data.data;
    } catch (error) {
      throw new Error(`error get recommendations: ${error}`);
    }
  },

  getFavorites: async (): Promise<TProduct[]> => {
    try {
      const res = await api.get<any>(`/favorites`);
      const raw = res.data;
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(raw?.data)) return raw.data;
      return [];
    } catch (error) {
      throw new Error(`error get favorites: ${error}`);
    }
  },

  addFavorite: async (productId: string) => {
    try {
      const res = await api.post<any>(`/favorites/${productId}`);
      return res.data?.data ?? res.data;
    } catch (error) {
      throw new Error(`error add favorite: ${error}`);
    }
  },

  removeFavorite: async (productId: string) => {
    try {
      const res = await api.delete<any>(`/favorites/${productId}`);
      return res.data?.data ?? res.data;
    } catch (error) {
      throw new Error(`error remove favorite: ${error}`);
    }
  },

  toggleFavorite: async (productId: string) => {
    try {
      const res = await api.post<any>(`/favorites/${productId}/toggle`);
      return res.data?.data ?? res.data;
    } catch (error) {
      throw new Error(`error toggle favorite: ${error}`);
    }
  },
};
