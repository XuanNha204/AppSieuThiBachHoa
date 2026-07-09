import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-get-random-values";
import "react-native-reanimated";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { Colors } from "@/utils";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
// ❌ vẫn import, nhưng không còn dùng persister nữa
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider, // 👈 thêm cái này
} from "@tanstack/react-query";
// ❌ BỎ PersistQueryClientProvider
// import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { AppState, AppStateStatus, Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ToastContainer } from "@/components/ui/Toast";

export const unstable_settings = {
  anchor: "(tabs)",
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // bạn có thể giữ 24h hoặc giảm về 5–10 phút cho nhẹ cache
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
    },
  },
});

// Vẫn khai báo, nhưng không dùng nữa (có thể xoá sau cho sạch)
const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
});

// Track online status
onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected);
  });
});

// Track app focus
function onAppStateChange(status: AppStateStatus) {
  if (Platform.OS !== "web") {
    focusManager.setFocused(status === "active");
  }
}

AppState.addEventListener("change", onAppStateChange);

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    // 🔁 ĐỔI TỪ PersistQueryClientProvider → QueryClientProvider
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={styles.container}>
        <BottomSheetModalProvider>
          <ThemeProvider
            value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
          >
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: Colors.Primary },
                headerTitleStyle: { color: Colors.Background },
                headerTintColor: Colors.Background,
              }}
            >
              {/* Nhóm auth */}
              <Stack.Screen name="auth" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ headerShown: false }} />
              <Stack.Screen
                name="register"
                options={{ headerShown: false }}
              />

              {/* ✅ QUÊN MẬT KHẨU – hiển thị "Quên mật khẩu" trên header */}
              <Stack.Screen
                name="forgot-password"
                options={{ title: "Quên mật khẩu" }}
              />

              {/* Checkout & Orders */}
              <Stack.Screen
                name="checkout"
                options={{ title: "Xác nhận đơn hàng" }}
              />
              <Stack.Screen
                name="orders/[orderId]"
                options={{ title: "Chi tiết đơn hàng" }}
              />

              {/* ✅ Trang search: ẩn hoàn toàn header mặc định */}
              <Stack.Screen
                name="search"
                options={{ headerShown: false }}
              />

              {/* Tabs chính */}
              <Stack.Screen
                name="(tabs)"
                options={{ headerShown: false }}
              />

              {/* Modal demo */}
              <Stack.Screen
                name="modal"
                options={{ presentation: "modal", title: "Modal" }}
              />
            </Stack>
            <StatusBar style="light" backgroundColor={Colors.Primary} />
            <ToastContainer />
          </ThemeProvider>
        </BottomSheetModalProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.Background },
});
