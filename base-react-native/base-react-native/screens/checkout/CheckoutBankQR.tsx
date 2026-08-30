import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { useQueryClient } from "@tanstack/react-query";
import {
  router,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import socketService from "@/utils/socket";

type TParams = {
  amount?: string | string[];
  orderId?: string | string[];
};

// Trạng thái kết nối socket
type SocketStatus = "connecting" | "connected" | "disconnected" | "error";

export default function CheckoutBankQR() {
  const params = useLocalSearchParams<TParams>();
  const navigation = useNavigation();
  const queryClient = useQueryClient();

  // State cho thông báo thanh toán thành công
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [paidOrder, setPaidOrder] = useState<any>(null);

  // State cho socket và polling
  const [socketStatus, setSocketStatus] = useState<SocketStatus>("connecting");
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    navigation.setOptions?.({
      title: "Thanh toán chuyển khoản",
    } as any);
  }, [navigation]);

  const { amountText, orderId } = useMemo(() => {
    const rawAmountParam = params.amount;
    const rawAmount = Array.isArray(rawAmountParam)
      ? rawAmountParam[0]
      : rawAmountParam;

    let num = 0;
    if (rawAmount != null) {
      const parsed = Number(rawAmount);
      if (Number.isFinite(parsed)) num = parsed;
    }

    const txt = `${num.toLocaleString("vi-VN")}đ`;

    const rawOrderIdParam = params.orderId;
    const oid = Array.isArray(rawOrderIdParam)
      ? rawOrderIdParam[0] || ""
      : rawOrderIdParam || "";

    return {
      amountText: txt,
      orderId: oid,
    };
  }, [params.amount, params.orderId]);

  const [qrUrl, setQrUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Hàm kiểm tra trạng thái đơn hàng qua API (fallback cho WebSocket)
  const checkOrderStatus = React.useCallback(async () => {
    if (!orderId || showSuccessModal) return;
    
    try {
      const order = await REQUEST_API.getOrderStatus(orderId);
      console.log("[Polling] Order status:", order.status, "| payment:", order.payment?.status);
      
      if (order.status === "paid") {
        console.log("[Polling] Payment confirmed via API!");
        setPaidOrder(order);
        setShowSuccessModal(true);
        queryClient.invalidateQueries({ queryKey: ["APP", "ORDER"] });
        // Dừng polling khi đã xác nhận thanh toán
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      }
    } catch (e) {
      console.log("[Polling] Error checking order status:", e);
    }
  }, [orderId, showSuccessModal, queryClient]);

  // Lắng nghe WebSocket event khi thanh toán thành công
  useEffect(() => {
    const socket = socketService.connect();

    // Theo dõi trạng thái kết nối socket
    if (socket.connected) {
      setSocketStatus("connected");
    }

    socket.on("connect", () => {
      console.log("Socket connected:", socket.id);
      setSocketStatus("connected");
    });

    socket.on("disconnect", () => {
      console.log("Socket disconnected");
      setSocketStatus("disconnected");
      // Khi socket ngắt, bật polling fallback
      if (!pollingIntervalRef.current && !showSuccessModal) {
        console.log("[Fallback] Starting polling due to socket disconnect");
        pollingIntervalRef.current = setInterval(checkOrderStatus, 5000);
      }
    });

    socket.on("connect_error", (error) => {
      console.warn("Socket connection error:", error.message);
      setSocketStatus("error");
      // Khi socket lỗi, bật polling fallback
      if (!pollingIntervalRef.current && !showSuccessModal) {
        console.log("[Fallback] Starting polling due to socket error");
        pollingIntervalRef.current = setInterval(checkOrderStatus, 5000);
      }
    });

    const handleOrderPaid = (order: any) => {
      console.log("Received order_paid event:", order);
      
      // Chỉ xử lý nếu order_id khớp với đơn hàng hiện tại
      if (order && order._id === orderId) {
        setPaidOrder(order);
        setShowSuccessModal(true);
        queryClient.invalidateQueries({ queryKey: ["APP", "ORDER"] });
      }
    };

    socket.on("order_paid", handleOrderPaid);

    // Nếu sau 3 giây socket chưa kết nối, bật polling fallback
    const connectionTimeout = setTimeout(() => {
      if (!socket.connected) {
        console.log("[Fallback] Socket not connected after 3s, starting polling");
        setSocketStatus("disconnected");
        if (!pollingIntervalRef.current && !showSuccessModal) {
          pollingIntervalRef.current = setInterval(checkOrderStatus, 5000);
        }
      }
    }, 3000);

    return () => {
      socket.off("order_paid", handleOrderPaid);
      socket.off("connect");
      socket.off("disconnect");
      socket.off("connect_error");
      clearTimeout(connectionTimeout);
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [orderId, queryClient, showSuccessModal, checkOrderStatus]);

  useEffect(() => {
    if (orderId) {
      REQUEST_API.getPaymentQR(orderId)
        .then((url) => {
          if (!url) setError("QR URL is null");
          else setQrUrl(url);
        })
        .catch((e) => {
          console.log("Failed to get QR", e);
          setError(e.message || "Failed to fetch QR");
        });
    }
  }, [orderId]);

  // Xử lý đóng modal và chuyển hướng
  const handleCloseModal = () => {
    setShowSuccessModal(false);
    router.replace("/(tabs)/order");
  };

  // Helper hiển thị trạng thái socket
  const getSocketStatusDisplay = () => {
    switch (socketStatus) {
      case "connected":
        return { text: "Đã kết nối - Đang chờ thanh toán", color: Colors.Success, bg: Colors.SuccessBg };
      case "connecting":
        return { text: "Đang kết nối...", color: Colors.Warning, bg: Colors.WarningBg };
      case "disconnected":
        return { text: "Mất kết nối - Đang kiểm tra tự động", color: Colors.Info, bg: Colors.InfoBg };
      case "error":
        return { text: "Lỗi kết nối - Đang kiểm tra tự động", color: Colors.Error, bg: Colors.ErrorBg };
    }
  };

  const statusDisplay = getSocketStatusDisplay();

  return (
    <SafeAreaView style={styles.container}>
      {/* Trạng thái kết nối */}
      <View style={[styles.statusBar, { backgroundColor: statusDisplay.bg }]}>
        <View style={[styles.statusDot, { backgroundColor: statusDisplay.color }]} />
        <Text style={[styles.statusText, { color: statusDisplay.color }]}>
          {statusDisplay.text}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Số tiền cần thanh toán</Text>
        <Text style={styles.amount}>{amountText}</Text>

        <View style={styles.qrWrapper}>
          {qrUrl ? (
            <Image
              source={{ uri: qrUrl }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          ) : (
            <Text>{error ? `Lỗi: ${error}` : (orderId ? "Đang tạo mã QR..." : "Lỗi: Không có mã đơn hàng")}</Text>
          )}
        </View>

        <View style={styles.info}>
          <Text style={styles.infoTitle}>Thông tin chuyển khoản</Text>
          <Text style={styles.infoText}>Ngân hàng: MB Bank</Text>
          <Text style={styles.infoText}>Số tài khoản: 150420047777</Text>
          <Text style={styles.infoText}>Chủ tài khoản: HUYNH XUAN NHA</Text>
          <Text style={styles.infoText}>
            Nội dung: {orderId || "Mã đơn hàng của bạn"}
          </Text>
        </View>
      </View>

      {/* Hướng dẫn thanh toán */}
      <View style={styles.guide}>
        <Text style={styles.guideTitle}>Hướng dẫn thanh toán:</Text>
        <Text style={styles.guideText}>1. Quét mã QR bằng ứng dụng ngân hàng</Text>
        <Text style={styles.guideText}>2. Nhập đúng số tiền và nội dung chuyển khoản</Text>
        <Text style={styles.guideText}>3. Hệ thống sẽ tự động xác nhận khi nhận được tiền</Text>
      </View>

      {/* Modal thông báo thành công */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.successIcon}>
              <Icon type="feather" name="check" size={32} color={Colors.OnPrimary} />
            </View>
            
            <Text style={styles.modalTitle}>Thanh toán thành công!</Text>
            <Text style={styles.modalText}>
              Cảm ơn bạn đã thanh toán. Đơn hàng của bạn đang được xử lý.
            </Text>
            
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={handleCloseModal}
              accessibilityRole="button"
              accessibilityLabel="Đóng thông báo thanh toán thành công"
            >
              <Text style={styles.closeButtonText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
    padding: Sizes.md,
  },
  card: {
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    padding: Sizes.lg,
    borderWidth: 1,
    borderColor: Colors.Border,
    ...Shadows.card,
  },
  label: {
    fontSize: Sizes.sm,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
  },
  amount: {
    fontSize: Sizes.xl,
    fontFamily: Typography.display,
    marginTop: Sizes.xs,
    marginBottom: Sizes.lg,
    color: Colors.Primary,
  },
  qrWrapper: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: Radius.md,
    overflow: "hidden",
    marginBottom: Sizes.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  qrImage: {
    width: "90%",
    height: "90%",
  },
  info: {
    gap: 4,
  },
  infoTitle: {
    fontSize: Sizes.sm,
    fontFamily: Typography.semibold,
    marginBottom: 4,
  },
  infoText: {
    fontSize: Sizes.sm,
  },
  guide: {
    marginTop: Sizes.lg,
    padding: Sizes.md,
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.Border,
  },
  guideTitle: {
    fontSize: Sizes.sm,
    fontFamily: Typography.semibold,
    marginBottom: Sizes.xs,
    color: Colors.Text,
  },
  guideText: {
    fontSize: Sizes.sm,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    marginBottom: 4,
  },
  // Status bar styles
  statusBar: {
    flexDirection: "row",
    alignItems: "center",
    padding: Sizes.sm,
    borderRadius: Radius.md,
    marginBottom: Sizes.md,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: Sizes.sm,
  },
  statusText: {
    fontSize: Sizes.sm,
    fontFamily: Typography.medium,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Sizes.lg,
  },
  modalContent: {
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    padding: Sizes.xl,
    alignItems: "center",
    width: "100%",
    maxWidth: 320,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.Success,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Sizes.md,
  },
  modalTitle: {
    fontSize: Sizes.xl,
    fontFamily: Typography.display,
    color: Colors.Text,
    marginBottom: Sizes.sm,
    textAlign: "center",
  },
  modalText: {
    fontSize: Sizes.md,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    textAlign: "center",
    marginBottom: Sizes.lg,
    lineHeight: 22,
  },
  closeButton: {
    backgroundColor: Colors.Primary,
    paddingVertical: Sizes.sm,
    paddingHorizontal: Sizes.xl,
    minHeight: 52,
    borderRadius: Radius.md,
    minWidth: 120,
    alignItems: "center",
  },
  closeButtonText: {
    color: Colors.OnPrimary,
    fontSize: Sizes.md,
    fontFamily: Typography.semibold,
  },
});
