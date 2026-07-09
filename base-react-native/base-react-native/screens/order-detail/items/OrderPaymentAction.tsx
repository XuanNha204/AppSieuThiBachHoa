import { Colors, Sizes } from "@/utils";
import { router } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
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
    backgroundColor: Colors.Background,
    padding: Sizes.sm,
    borderRadius: Sizes.xs,
    gap: Sizes.sm,
  },
  title: {
    fontSize: Sizes.wpx(16),
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: Sizes.sm,
    color: Colors.Secondary,
  },
  amount: {
    fontSize: Sizes.md,
    fontWeight: "700",
    color: Colors.Primary,
  },
  button: {
    backgroundColor: Colors.Primary,
    paddingVertical: Sizes.sm,
    borderRadius: Sizes.xs,
    alignItems: "center",
  },
  buttonText: {
    color: Colors.Background,
    fontSize: Sizes.md,
    fontWeight: "600",
  },
  hint: {
    fontSize: Sizes["3xs"],
    color: Colors.Secondary,
    textAlign: "center",
  },
});
