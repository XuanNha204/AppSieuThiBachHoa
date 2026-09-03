import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts as useInterFonts,
} from "@expo-google-fonts/inter";
import {
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
  useFonts as usePlayfairFonts,
} from "@expo-google-fonts/playfair-display";
import "react-native-get-random-values";
import "react-native-reanimated";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { Colors } from "@/utils";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import NetInfo from "@react-native-community/netinfo";
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { AppState, AppStateStatus, Platform, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ToastContainer } from "@/components/ui/Toast";
import { initializeLanguage } from "@/i18n";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation();
  const [languageReady, setLanguageReady] = useState(false);
  const [interLoaded, interError] = useInterFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [playfairLoaded, playfairError] = usePlayfairFonts({
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });

  useEffect(() => {
    initializeLanguage()
      .catch(() => undefined)
      .finally(() => setLanguageReady(true));
  }, []);

  if (
    !languageReady ||
    ((!interLoaded || !playfairLoaded) && !interError && !playfairError)
  ) {
    return null;
  }

  const navigationTheme = {
    ...(colorScheme === "dark" ? DarkTheme : DefaultTheme),
    colors: {
      ...(colorScheme === "dark" ? DarkTheme.colors : DefaultTheme.colors),
      primary: Colors.Primary,
      background: Colors.Background,
      card: Colors.Surface,
      text: Colors.Text,
      border: Colors.Border,
      notification: Colors.Secondary,
    },
  };

  return (
    // Use the regular provider for predictable native startup behavior.
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={styles.container}>
        <BottomSheetModalProvider>
          <ThemeProvider value={navigationTheme}>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: Colors.Surface },
                headerTitleStyle: {
                  color: Colors.Text,
                  fontFamily: "PlayfairDisplay_600SemiBold",
                  fontSize: 20,
                },
                headerTintColor: Colors.Primary,
                headerShadowVisible: false,
                contentStyle: { backgroundColor: Colors.Background },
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
                options={{ title: t("Quên mật khẩu") }}
              />

              {/* Checkout & Orders */}
              <Stack.Screen
                name="checkout"
                options={{ title: t("Xác nhận đơn hàng") }}
              />
              <Stack.Screen
                name="checkout-qr"
                options={{
                  title: t("Thanh toán chuyển khoản"),
                  headerTitleAlign: "center",
                }}
              />
              <Stack.Screen
                name="orders/[orderId]"
                options={{ title: t("Chi tiết đơn hàng") }}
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

            </Stack>
            <StatusBar style="dark" backgroundColor={Colors.Surface} />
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
