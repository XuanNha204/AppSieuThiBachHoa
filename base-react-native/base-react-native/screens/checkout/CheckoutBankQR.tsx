import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { showToast } from "@/components/ui/Toast";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import socketService from "@/utils/socket";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type TParams = {
  amount?: string | string[];
  orderId?: string | string[];
};

// Trạng thái kết nối socket
type SocketStatus = "connecting" | "connected" | "disconnected" | "error";

type PaymentStatusDisplay = {
  title: string;
  description: string;
  color: string;
  backgroundColor: string;
  icon: "cloud-done" | "sync" | "wifi-off" | "error-outline";
};

const BANK_DETAILS = {
  bank: "MB Bank",
  accountNumber: "150420047777",
  accountName: "HUYNH XUAN NHA",
} as const;

export default function CheckoutBankQR() {
  const params = useLocalSearchParams<TParams>();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [socketStatus, setSocketStatus] = useState<SocketStatus>("connecting");
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
  const qrSize = Math.min(Math.max(width - 64, 216), 264);

  // Hàm kiểm tra trạng thái đơn hàng qua API (fallback cho WebSocket)
  const checkOrderStatus = React.useCallback(async () => {
    if (!orderId || showSuccessModal) return false;
    
    try {
      const order = await REQUEST_API.getOrderStatus(orderId);
      console.log("[Polling] Order status:", order.status, "| payment:", order.payment?.status);
      
      if (order.status === "paid") {
        console.log("[Polling] Payment confirmed via API!");
        setShowSuccessModal(true);
        queryClient.invalidateQueries({ queryKey: ["APP", "ORDER"] });
        // Dừng polling khi đã xác nhận thanh toán
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        return true;
      }
      return false;
    } catch (e) {
      console.log("[Polling] Error checking order status:", e);
      return false;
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

  const loadPaymentQR = React.useCallback(async () => {
    setError(null);
    setQrUrl(null);

    if (!orderId) {
      setError("Không tìm thấy mã đơn hàng.");
      return;
    }

    try {
      const url = await REQUEST_API.getPaymentQR(orderId);
      if (!url) throw new Error("QR URL is empty");
      setQrUrl(url);
    } catch (e) {
      console.log("Failed to get QR", e);
      setError("Không thể tạo mã QR. Vui lòng thử lại.");
    }
  }, [orderId]);

  useEffect(() => {
    void loadPaymentQR();
  }, [loadPaymentQR]);

  // Xử lý đóng modal và chuyển hướng
  const handleCloseModal = () => {
    setShowSuccessModal(false);
    router.replace("/(tabs)/order");
  };

  const handleManualCheck = async () => {
    if (isCheckingPayment) return;
    setIsCheckingPayment(true);
    try {
      const isPaid = await checkOrderStatus();
      if (!isPaid) {
        showToast("Chưa ghi nhận giao dịch. Hệ thống vẫn đang tự kiểm tra.", "info");
      }
    } finally {
      setIsCheckingPayment(false);
    }
  };

  // Helper hiển thị trạng thái socket
  const getSocketStatusDisplay = (): PaymentStatusDisplay => {
    switch (socketStatus) {
      case "connected":
        return {
          title: "Đang chờ thanh toán",
          description: "Hệ thống đang theo dõi giao dịch tự động.",
          color: Colors.Success,
          backgroundColor: Colors.SuccessBg,
          icon: "cloud-done",
        };
      case "connecting":
        return {
          title: "Đang thiết lập kết nối",
          description: "Vui lòng giữ màn hình trong giây lát.",
          color: Colors.Warning,
          backgroundColor: Colors.WarningBg,
          icon: "sync",
        };
      case "disconnected":
        return {
          title: "Vẫn đang kiểm tra tự động",
          description: "Ứng dụng đang đối chiếu giao dịch mỗi 5 giây.",
          color: Colors.Info,
          backgroundColor: Colors.InfoBg,
          icon: "wifi-off",
        };
      case "error":
        return {
          title: "Đang kiểm tra qua máy chủ",
          description: "Kết nối trực tiếp gián đoạn nhưng thanh toán vẫn an toàn.",
          color: Colors.Warning,
          backgroundColor: Colors.WarningBg,
          icon: "error-outline",
        };
    }
  };

  const statusDisplay = getSocketStatusDisplay();

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.contentColumn}>
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.statusCard,
              { backgroundColor: statusDisplay.backgroundColor },
            ]}
          >
            <View style={[styles.statusIcon, { borderColor: statusDisplay.color }]}>
              {socketStatus === "connecting" ? (
                <ActivityIndicator size="small" color={statusDisplay.color} />
              ) : (
                <Icon
                  type="material"
                  name={statusDisplay.icon}
                  size={Sizes.lg}
                  color={statusDisplay.color}
                />
              )}
            </View>
            <View style={styles.statusCopy}>
              <Text style={[styles.statusTitle, { color: statusDisplay.color }]}>
                {statusDisplay.title}
              </Text>
              <Text style={styles.statusDescription}>{statusDisplay.description}</Text>
            </View>
          </View>

          <View style={styles.amountCard}>
            <View style={styles.amountHeader}>
              <Text style={styles.amountLabel}>SỐ TIỀN THANH TOÁN</Text>
              <View style={styles.secureBadge}>
                <Icon
                  type="material"
                  name="verified-user"
                  size={Sizes.md}
                  color="#DDEBDD"
                />
                <Text style={styles.secureBadgeText}>Bảo mật</Text>
              </View>
            </View>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.amount}
            >
              {amountText}
            </Text>
            <Text style={styles.amountHint}>
              Vui lòng chuyển đúng số tiền để đơn hàng được xác nhận tự động.
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeading}>
              <View style={styles.sectionIcon}>
                <Icon
                  type="material"
                  name="qr-code-2"
                  size={Sizes.xl}
                  color={Colors.Primary}
                />
              </View>
              <View style={styles.sectionHeadingCopy}>
                <Text style={styles.sectionTitle}>Quét mã VietQR</Text>
                <Text style={styles.sectionSubtitle}>
                  Mở ứng dụng ngân hàng và quét mã bên dưới
                </Text>
              </View>
            </View>

            <View style={[styles.qrWrapper, { width: qrSize, height: qrSize }]}>
              {qrUrl ? (
                <Image
                  accessibilityLabel={`Mã QR thanh toán ${amountText}`}
                  source={{ uri: qrUrl }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
              ) : error ? (
                <View style={styles.qrState}>
                  <Icon
                    type="material"
                    name="error-outline"
                    size={Sizes["2xl"]}
                    color={Colors.Error}
                  />
                  <Text style={styles.qrErrorText}>{error}</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Tạo lại mã QR"
                    activeOpacity={0.75}
                    onPress={loadPaymentQR}
                    style={styles.retryButton}
                  >
                    <Text style={styles.retryButtonText}>Thử lại</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.qrState}>
                  <ActivityIndicator size="large" color={Colors.Primary} />
                  <Text style={styles.qrLoadingText}>Đang tạo mã thanh toán...</Text>
                </View>
              )}
            </View>

            <View style={styles.qrNotice}>
              <Icon
                type="material"
                name="info-outline"
                size={Sizes.md}
                color={Colors.Info}
              />
              <Text style={styles.qrNoticeText}>
                Thông tin số tiền và nội dung đã được điền sẵn trong mã QR.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Thông tin chuyển khoản</Text>
            <Text style={styles.bankHint}>Có thể nhấn giữ nội dung để sao chép</Text>

            <PaymentDetailRow
              icon="account-balance"
              label="Ngân hàng"
              value={BANK_DETAILS.bank}
            />
            <PaymentDetailRow
              icon="credit-card"
              label="Số tài khoản"
              value={BANK_DETAILS.accountNumber}
            />
            <PaymentDetailRow
              icon="person-outline"
              label="Chủ tài khoản"
              value={BANK_DETAILS.accountName}
            />
            <PaymentDetailRow
              emphasized
              icon="receipt-long"
              label="Nội dung chuyển khoản"
              value={orderId || "Mã đơn hàng của bạn"}
            />
          </View>

          <View style={styles.guideCard}>
            <Text style={styles.sectionTitle}>Thanh toán trong 3 bước</Text>
            <GuideStep
              number="1"
              title="Mở ứng dụng ngân hàng"
              description="Chọn chức năng quét mã QR hoặc chuyển khoản."
            />
            <GuideStep
              number="2"
              title="Kiểm tra thông tin"
              description="Đối chiếu người nhận, số tiền và nội dung giao dịch."
            />
            <GuideStep
              number="3"
              title="Xác nhận chuyển khoản"
              description="Hệ thống sẽ cập nhật đơn hàng ngay khi nhận được tiền."
              last
            />
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Kiểm tra trạng thái thanh toán"
            activeOpacity={0.82}
            disabled={isCheckingPayment}
            onPress={handleManualCheck}
            style={[
              styles.checkButton,
              isCheckingPayment && styles.checkButtonDisabled,
            ]}
          >
            {isCheckingPayment ? (
              <ActivityIndicator size="small" color={Colors.OnPrimary} />
            ) : (
              <Icon
                type="material"
                name="refresh"
                size={Sizes.lg}
                color={Colors.OnPrimary}
              />
            )}
            <Text style={styles.checkButtonText}>
              {isCheckingPayment ? "Đang kiểm tra..." : "Kiểm tra thanh toán"}
            </Text>
          </TouchableOpacity>

          <View style={styles.safetyNote}>
            <Icon
              type="material"
              name="shield"
              size={Sizes.md}
              color={Colors.TextMuted}
            />
            <Text style={styles.safetyNoteText}>
              Không đóng ứng dụng ngân hàng cho đến khi giao dịch hoàn tất.
            </Text>
          </View>
        </View>
      </ScrollView>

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
              <Icon
                type="material"
                name="check"
                size={Sizes["2xl"]}
                color={Colors.OnPrimary}
              />
            </View>

            <Text style={styles.modalEyebrow}>GIAO DỊCH ĐÃ XÁC NHẬN</Text>
            <Text style={styles.modalTitle}>Thanh toán thành công!</Text>
            <Text style={styles.modalAmount}>{amountText}</Text>
            <Text style={styles.modalText}>
              Cảm ơn bạn. Đơn hàng đã được ghi nhận và đang chờ xử lý.
            </Text>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleCloseModal}
              accessibilityRole="button"
              accessibilityLabel="Xem đơn hàng vừa thanh toán"
              activeOpacity={0.82}
            >
              <Text style={styles.closeButtonText}>Xem đơn hàng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

type PaymentDetailRowProps = {
  icon: "account-balance" | "credit-card" | "person-outline" | "receipt-long";
  label: string;
  value: string;
  emphasized?: boolean;
};

function PaymentDetailRow({
  icon,
  label,
  value,
  emphasized = false,
}: PaymentDetailRowProps) {
  return (
    <View style={[styles.detailRow, emphasized && styles.detailRowEmphasized]}>
      <View style={styles.detailIcon}>
        <Icon
          type="material"
          name={icon}
          size={Sizes.lg}
          color={emphasized ? Colors.Secondary : Colors.Primary}
        />
      </View>
      <View style={styles.detailCopy}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text
          selectable
          numberOfLines={emphasized ? 2 : 1}
          style={[styles.detailValue, emphasized && styles.detailValueEmphasized]}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

type GuideStepProps = {
  number: string;
  title: string;
  description: string;
  last?: boolean;
};

function GuideStep({ number, title, description, last = false }: GuideStepProps) {
  return (
    <View style={styles.guideStep}>
      <View style={styles.guideRail}>
        <View style={styles.guideNumber}>
          <Text style={styles.guideNumberText}>{number}</Text>
        </View>
        {!last && <View style={styles.guideLine} />}
      </View>
      <View style={styles.guideCopy}>
        <Text style={styles.guideStepTitle}>{title}</Text>
        <Text style={styles.guideStepDescription}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  scrollContent: {
    paddingHorizontal: Sizes.md,
    paddingTop: Sizes.md,
    paddingBottom: Sizes["2xl"],
  },
  contentColumn: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: Sizes.md,
  },
  statusCard: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radius.md,
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes.sm,
  },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.62)",
  },
  statusCopy: {
    flex: 1,
    marginLeft: Sizes.sm,
  },
  statusTitle: {
    fontSize: Sizes.sm,
    fontFamily: Typography.semibold,
  },
  statusDescription: {
    marginTop: 2,
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(17),
    fontFamily: Typography.body,
  },
  amountCard: {
    overflow: "hidden",
    backgroundColor: Colors.Primary,
    borderRadius: Radius.lg,
    padding: Sizes.lg,
    ...Shadows.card,
  },
  amountHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Sizes.sm,
  },
  amountLabel: {
    flex: 1,
    color: "rgba(255,255,255,0.72)",
    fontSize: Sizes.wpx(11),
    letterSpacing: 0.8,
    fontFamily: Typography.semibold,
  },
  secureBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.wpx(4),
    borderRadius: Radius.pill,
    paddingHorizontal: Sizes.xs,
    paddingVertical: Sizes.wpx(5),
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  secureBadgeText: {
    color: "#DDEBDD",
    fontSize: Sizes.wpx(11),
    fontFamily: Typography.medium,
  },
  amount: {
    marginTop: Sizes.sm,
    color: "#FFF8E8",
    fontSize: Sizes.wpx(34),
    lineHeight: Sizes.wpx(43),
    fontFamily: Typography.display,
  },
  amountHint: {
    maxWidth: 380,
    marginTop: Sizes.xs,
    color: "rgba(255,255,255,0.72)",
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(18),
    fontFamily: Typography.body,
  },
  card: {
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    padding: Sizes.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    ...Shadows.soft,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Sizes.md,
  },
  sectionIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.PrimarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Sizes.sm,
  },
  sectionHeadingCopy: {
    flex: 1,
  },
  sectionTitle: {
    color: Colors.Text,
    fontSize: Sizes.md,
    lineHeight: Sizes.wpx(22),
    fontFamily: Typography.semibold,
  },
  sectionSubtitle: {
    marginTop: 2,
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(17),
    fontFamily: Typography.body,
  },
  qrWrapper: {
    alignSelf: "center",
    borderRadius: Radius.md,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.Border,
  },
  qrImage: {
    width: "100%",
    height: "100%",
  },
  qrState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Sizes.lg,
  },
  qrLoadingText: {
    marginTop: Sizes.sm,
    color: Colors.TextMuted,
    fontSize: Sizes.sm,
    fontFamily: Typography.medium,
  },
  qrErrorText: {
    marginTop: Sizes.sm,
    color: Colors.Error,
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(18),
    textAlign: "center",
    fontFamily: Typography.medium,
  },
  retryButton: {
    minHeight: 44,
    justifyContent: "center",
    marginTop: Sizes.sm,
    paddingHorizontal: Sizes.md,
    borderRadius: Radius.sm,
    backgroundColor: Colors.ErrorBg,
  },
  retryButtonText: {
    color: Colors.Error,
    fontSize: Sizes.sm,
    fontFamily: Typography.semibold,
  },
  qrNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Sizes.xs,
    marginTop: Sizes.md,
    padding: Sizes.sm,
    borderRadius: Radius.sm,
    backgroundColor: Colors.InfoBg,
  },
  qrNoticeText: {
    flex: 1,
    color: Colors.Info,
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(18),
    fontFamily: Typography.body,
  },
  bankHint: {
    marginTop: Sizes.wpx(2),
    marginBottom: Sizes.xs,
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(11),
    fontFamily: Typography.body,
  },
  detailRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: Colors.Border,
  },
  detailRowEmphasized: {
    minHeight: 74,
    marginTop: Sizes.xs,
    paddingHorizontal: Sizes.sm,
    borderBottomWidth: 0,
    borderRadius: Radius.sm,
    backgroundColor: Colors.WarningBg,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.SurfaceMuted,
    marginRight: Sizes.sm,
  },
  detailCopy: {
    flex: 1,
    minWidth: 0,
  },
  detailLabel: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(11),
    lineHeight: Sizes.wpx(16),
    fontFamily: Typography.body,
  },
  detailValue: {
    marginTop: Sizes.wpx(2),
    color: Colors.Text,
    fontSize: Sizes.sm,
    lineHeight: Sizes.wpx(19),
    fontFamily: Typography.semibold,
  },
  detailValueEmphasized: {
    color: Colors.Secondary,
  },
  guideCard: {
    padding: Sizes.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.Surface,
    borderWidth: 1,
    borderColor: Colors.Border,
  },
  guideStep: {
    minHeight: 72,
    flexDirection: "row",
    marginTop: Sizes.sm,
  },
  guideRail: {
    width: 32,
    alignItems: "center",
    marginRight: Sizes.sm,
  },
  guideNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.PrimarySoft,
  },
  guideNumberText: {
    color: Colors.Primary,
    fontSize: Sizes.sm,
    fontFamily: Typography.bold,
  },
  guideLine: {
    flex: 1,
    width: 1,
    marginTop: Sizes.wpx(4),
    backgroundColor: Colors.Border,
  },
  guideCopy: {
    flex: 1,
    paddingBottom: Sizes.sm,
  },
  guideStepTitle: {
    color: Colors.Text,
    fontSize: Sizes.sm,
    lineHeight: Sizes.wpx(19),
    fontFamily: Typography.semibold,
  },
  guideStepDescription: {
    marginTop: Sizes.wpx(3),
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(18),
    fontFamily: Typography.body,
  },
  checkButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes.xs,
    borderRadius: Radius.md,
    backgroundColor: Colors.Secondary,
    ...Shadows.soft,
  },
  checkButtonDisabled: {
    opacity: 0.68,
  },
  checkButtonText: {
    color: Colors.OnPrimary,
    fontSize: Sizes.md,
    fontFamily: Typography.semibold,
  },
  safetyNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes.wpx(6),
    paddingHorizontal: Sizes.md,
  },
  safetyNoteText: {
    flexShrink: 1,
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(11),
    lineHeight: Sizes.wpx(16),
    textAlign: "center",
    fontFamily: Typography.body,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.Overlay,
    justifyContent: "center",
    alignItems: "center",
    padding: Sizes.lg,
  },
  modalContent: {
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    padding: Sizes.lg,
    alignItems: "center",
    width: "100%",
    maxWidth: 360,
    borderWidth: 1,
    borderColor: Colors.Border,
    ...Shadows.floating,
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
  modalEyebrow: {
    color: Colors.Success,
    fontSize: Sizes.wpx(10),
    letterSpacing: 0.8,
    fontFamily: Typography.bold,
  },
  modalTitle: {
    marginTop: Sizes.xs,
    fontSize: Sizes.wpx(22),
    fontFamily: Typography.display,
    color: Colors.Text,
    textAlign: "center",
  },
  modalAmount: {
    marginTop: Sizes.sm,
    color: Colors.Primary,
    fontSize: Sizes.xl,
    fontFamily: Typography.bold,
  },
  modalText: {
    marginTop: Sizes.sm,
    fontSize: Sizes.sm,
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
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  closeButtonText: {
    color: Colors.OnPrimary,
    fontSize: Sizes.md,
    fontFamily: Typography.semibold,
  },
});
