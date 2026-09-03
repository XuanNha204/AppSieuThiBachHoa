import { Text } from "@/components/ui/LocalizedText";
import { list_status } from "@/screens/order/Order";
import { Colors, Radius, Shadows, Sizes } from "@/utils";
import dayjs from "dayjs";
import { StyleSheet, View } from "react-native";
import { useOrderById } from "../modues/useOrderById";

export function OrderRecipientInformation() {
  const { data: order } = useOrderById();
  return (
    <View style={styles.container}>
      <Text>Thông tin vận chuyển</Text>
      <View
        style={{
          flexDirection: "row",
          gap: Sizes.md,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text>Số điện thoại</Text>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text>{order?.phone}</Text>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: Sizes.md,
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <Text>Địa chỉ nhận</Text>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text>{order?.address}</Text>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: Sizes.md,
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <Text>ghi chú</Text>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text>{order?.note || "Không có"}</Text>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: Sizes.md,
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <Text>Thời gian đặt hàng</Text>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text>{dayjs(order?.createdAt).format("DD/MM/YYYY HH:mm")}</Text>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: Sizes.md,
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <Text>Tình trạng đơn</Text>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text style={{ color: Colors.Primary }}>
            {list_status?.find((s) => s.key.toLowerCase() === String(order?.status).toLowerCase())?.label}
          </Text>
        </View>
      </View>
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
    gap: Sizes.xs,
  },
});
