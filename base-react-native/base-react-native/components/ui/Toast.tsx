import { Pressable } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  View,
} from "react-native";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Typography } from "@/utils";

// ── Types ────────────────────────────────────────────────────────────────────

export type ToastType = "success" | "error" | "warning" | "info";

interface ToastPayload {
  id: string;
  message: string;
  type: ToastType;
}

// ── Icons ────────────────────────────────────────────────────────────────────

const ICONS = {
  success: "check",
  error: "x",
  warning: "alert-triangle",
  info: "info",
} as const;

const COLORS: Record<ToastType, { bg: string; border: string; icon: string; text: string }> = {
  success: { bg: Colors.SuccessBg, border: Colors.Success, icon: Colors.Success, text: "#166534" },
  error:   { bg: Colors.ErrorBg,   border: Colors.Error,   icon: Colors.Error,   text: "#991b1b" },
  warning: { bg: Colors.WarningBg, border: Colors.Warning, icon: Colors.Warning, text: "#92400e" },
  info:    { bg: Colors.InfoBg,   border: Colors.Info,    icon: Colors.Info,    text: "#1e40af" },
};

const LABELS: Record<ToastType, string> = {
  success: "Thành công",
  error:   "Lỗi",
  warning: "Cảnh báo",
  info:    "Thông tin",
};

// ── Context ──────────────────────────────────────────────────────────────────

let globalShowFn: ((message: string, type?: ToastType) => void) | null = null;

export function showToast(message: string, type: ToastType = "info") {
  globalShowFn?.(message, type);
}

// ── Toast Item Component ──────────────────────────────────────────────────────

function ToastItem({
  item,
  onDismiss,
}: {
  item: ToastPayload;
  onDismiss: (id: string) => void;
}) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const colors = COLORS[item.type];

  const dismissItem = useCallback((id: string) => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => onDismiss(id));
  }, [fadeAnim, onDismiss, slideAnim]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 100,
        friction: 12,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      dismissItem(item.id);
    }, 3000);

    return () => clearTimeout(timer);
  }, [dismissItem, fadeAnim, item.id, slideAnim]);

  return (
    <Animated.View
      style={[
        styles.toastItem,
        {
          backgroundColor: colors.bg,
          borderLeftColor: colors.border,
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      {/* Icon badge */}
      <View style={[styles.iconBadge, { backgroundColor: colors.border }]}>
        <Icon type="feather" name={ICONS[item.type]} size={16} color={Colors.OnPrimary} />
      </View>

      {/* Content */}
      <View style={styles.toastContent}>
        <Text style={[styles.toastLabel, { color: colors.text }]}>
          {LABELS[item.type]}
        </Text>
        <Text style={[styles.toastMessage, { color: colors.text }]}>
          {item.message}
        </Text>
      </View>

      {/* Dismiss */}
      <Pressable accessibilityRole="button" accessibilityLabel="Đóng thông báo" onPress={() => dismissItem(item.id)} style={styles.dismissBtn}>
        <Icon type="feather" name="x" size={18} color={colors.text} />
      </Pressable>
    </Animated.View>
  );
}

// ── Toast Container ───────────────────────────────────────────────────────────

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastPayload[]>([]);
  const idCounter = useRef(0);

  const addToast = useCallback((message: string, type: ToastType = "info") => {
    const id = `toast-${++idCounter.current}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Register globally
  useEffect(() => {
    globalShowFn = addToast;
    return () => { globalShowFn = null; };
  }, [addToast]);

  return (
    <View style={styles.container} pointerEvents="box-none">
      {toasts.map((item) => (
        <ToastItem key={item.id} item={item} onDismiss={removeToast} />
      ))}
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const { width: SCREEN_W } = Dimensions.get("window");

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 60,
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: "flex-end",
  },
  toastItem: {
    width: SCREEN_W - 32,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderLeftWidth: 4,
    marginBottom: 10,
    ...Shadows.card,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  toastContent: { flex: 1 },
  toastLabel: { fontSize: 13, fontFamily: Typography.bold, marginBottom: 2 },
  toastMessage: { fontSize: 13, lineHeight: 18, fontFamily: Typography.body },
  dismissBtn: { minWidth: 44, minHeight: 44, marginLeft: 4, alignItems: "center", justifyContent: "center" },
});
