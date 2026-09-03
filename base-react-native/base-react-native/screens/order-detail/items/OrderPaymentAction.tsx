import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useOrderById } from "../modues/useOrderById";

export function OrderPaymentAction() {
  const { data: order } = useOrderById();

  const isPending = order?.status === "pending";
  const orderId = order?._id;
  const total = order?.total ?? 0;

  if (!isPending) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Thanh toán</Text>
      
      <View style={styles.row}>
        <Text style={styles.label}>Số tiền cần thanh toán</Text>
        <Text style={styles.amount}>{total.toLocaleString("vi-VN")}đ</Text>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={() => {
          router.push(`/checkout-qr?amount=${total}&orderId=${orderId}`);
        }}
      >
        <Text style={styles.buttonText}>Thanh toán ngay</Text>
      </TouchableOpacity>

      <Text style={styles.hint}>
        Sau khi thanh toán, hệ thống sẽ tự động cập nhật trạng thái đơn hàng
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.Surface,
    padding: Sizes.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.Border,
    ...Shadows.soft,
    gap: Sizes.sm,
  },
  title: {
    fontSize: Sizes.wpx(16),
    fontFamily: Typography.heading,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: Sizes.sm,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
  },
  amount: {
    fontSize: Sizes.md,
    fontFamily: Typography.bold,
    color: Colors.Secondary,
  },
  button: {
    backgroundColor: Colors.Primary,
    paddingVertical: Sizes.sm,
    minHeight: 52,
    borderRadius: Radius.md,
    alignItems: "center",
  },
  buttonText: {
    color: Colors.OnPrimary,
    fontSize: Sizes.md,
    fontFamily: Typography.semibold,
  },
  hint: {
    fontSize: Sizes["3xs"],
    color: Colors.Secondary,
    textAlign: "center",
  },
});
