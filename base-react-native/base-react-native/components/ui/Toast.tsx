import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Colors, Sizes } from "@/utils";

// ── Types ────────────────────────────────────────────────────────────────────

export type ToastType = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

// ── Icons ────────────────────────────────────────────────────────────────────

const ICONS: Record<ToastType, string> = {
  success: "✓",
  error: "✕",
  warning: "⚠",
  info: "i",
};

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

const ToastContext = createContext<ToastContextValue | null>(null);

let globalShowFn: ((message: string, type?: ToastType) => void) | null = null;

export function showToast(message: string, type: ToastType = "info") {
  globalShowFn?.(message, type);
}

export function toastSuccess(message: string) { showToast(message, "success"); }
export function toastError(message: string)   { showToast(message, "error"); }
export function toastWarning(message: string)  { showToast(message, "warning"); }
export function toastInfo(message: string)     { showToast(message, "info"); }

// ── Toast Item Component ──────────────────────────────────────────────────────

function ToastItem({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const colors = COLORS[item.type];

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
  }, [item.id]);

  const dismissItem = (id: string) => {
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
  };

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
        <Text style={styles.iconText}>{ICONS[item.type]}</Text>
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
      <Pressable onPress={() => dismissItem(item.id)} style={styles.dismissBtn}>
        <Text style={[styles.dismissText, { color: colors.text }]}>✕</Text>
      </Pressable>
    </Animated.View>
  );
}

// ── Toast Container ───────────────────────────────────────────────────────────

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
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
    <View style={styles.container} pointerEvents="none">
      {toasts.map((item) => (
        <ToastItem key={item.id} item={item} onDismiss={removeToast} />
      ))}
    </View>
  );
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idCounter = useRef(0);

  const addToast = useCallback((message: string, type: ToastType = "info") => {
    const id = `toast-${++idCounter.current}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    globalShowFn = addToast;
    return () => { globalShowFn = null; };
  }, [addToast]);

  const value: ToastContextValue = {
    toast: addToast,
    success: (msg) => addToast(msg, "success"),
    error: (msg) => addToast(msg, "error"),
    warning: (msg) => addToast(msg, "warning"),
    info: (msg) => addToast(msg, "info"),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Fallback: use global functions when called outside provider
    return {
      toast: showToast,
      success: toastSuccess,
      error: toastError,
      warning: toastWarning,
      info: toastInfo,
    };
  }
  return ctx;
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
    borderRadius: 10,
    borderLeftWidth: 4,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 4,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  iconText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  toastContent: { flex: 1 },
  toastLabel: { fontSize: 13, fontWeight: "700", marginBottom: 2 },
  toastMessage: { fontSize: 13, lineHeight: 18 },
  dismissBtn: { padding: 4, marginLeft: 8 },
  dismissText: { fontSize: 14, opacity: 0.6 },
});
