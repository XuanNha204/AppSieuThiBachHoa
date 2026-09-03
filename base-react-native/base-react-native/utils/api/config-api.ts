// utils/api/request.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";

// ⚠️ Đổi IP tùy môi trường:
// - Android Emulator: http://10.0.2.2:5005
// - iOS Simulator: http://localhost:5005
// - Thiết bị thật (cùng mạng): http://<IP-máy-bạn>:5005
// - Ngrok (HTTPS tunnel - hoạt động mọi nơi):
// export const BASE_URL_BE = "https://xxx.ngrok-free.dev";
export const BASE_URL_BE = "http://192.168.1.16:5005";

const api = axios.create({
  baseURL: BASE_URL_BE,
  timeout: 60000, // 60s — AI model local cần nhiều thời gian hơn
});

api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem("accessToken");

    // ✅ CHỈ gắn token cho các request KHÔNG phải login
    // Loại trừ: /auth/local/login và /auth/local/signup
    if (token) {
      const url = config.url || "";
      const isAuthRequest =
        url.includes("/auth/local/login") ||
        url.includes("/auth/local/signup") ||
        url.includes("/auth/social") ||
        url.includes("/auth/forgot-password");

      if (!isAuthRequest) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

import { router } from "expo-router";

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem("accessToken");
      router.replace("/login");
    }
    return Promise.reject(error);
  }
);

export const REQUEST_API = api;
export default api;
