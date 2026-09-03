import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { BASE_URL_BE, Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { formatVND } from "@/utils/helpers";
import dayjs from "dayjs";
import { router } from "expo-router";
import { useCallback } from "react";
import { useController } from "react-hook-form";
import {
  FlatList,
  Image,
  StyleSheet,
  View,
} from "react-native";
import { useOrders } from "./modules/useOrder";
import { REQUEST_API } from "@/utils/api/request";
import { EmptyOrders } from "@/components/ui/EmptyState";

export type TStatus =
  | "all"
  | "pending"
  | "shipping"
  | "paid"
  | "completed"
  | "cancelled";

export const list_status: { key: TStatus; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "pending", label: "Đang chờ" },
  { key: "shipping", label: "Đang vận chuyển" },
  { key: "paid", label: "Đã thanh toán" },
  { key: "completed", label: "Đã hoàn thành" },
  { key: "cancelled", label: "Đã hủy" },
];

export function Order() {
  const {
    data: orders = [],
    isFetching,
    refetch,
  } = useOrders();

  const {
    field: { value: status, onChange },
  } = useController({ name: "status" });

  /**
   * ✅ FIX LOGIC TRẠNG THÁI
   * - completed ⟹ luôn là đã thanh toán
   * - paid tab = paid + shipping + completed
   */
  const filteredOrders = (() => {
    if (!status || status === "all") return orders as any[];

    if (status === "paid") {
      return (orders as any[]).filter((o) =>
        ["paid", "shipping", "completed"].includes(String(o?.status).toLowerCase())
      );
    }

    return (orders as any[]).filter((o) => String(o?.status).toLowerCase() === status.toLowerCase());
  })();

  const handleRefetch = async () => {
    await refetch();
  };

  const handleSelectStatus = (status: TStatus) => {
    onChange(status);
  };

  const renderemptyComponent = useCallback(() => {
    return (
      <EmptyOrders onExplore={() => router.push("/")} />
    );
  }, []);

  return (
    <View style={styles.container}>
      {/* TAB TRẠNG THÁI */}
      <View style={{ backgroundColor: Colors.Surface, paddingVertical: 6 }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={list_status}
          keyExtractor={(item, index) => item.key + index}
          renderItem={({ item }) => {
            const isActive = item.key === status;

            return (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Lọc đơn hàng: ${item.label}`}
                onPress={() => handleSelectStatus(item.key)}
                style={{
                  paddingHorizontal: Sizes.sm,
                  minHeight: 44,
                  justifyContent: "center",
                  marginHorizontal: 3,
                  borderRadius: Radius.pill,
                  backgroundColor: isActive ? Colors.PrimarySoft : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: Sizes.md,
                    color: isActive ? Colors.Primary : Colors.TextMuted,
                    fontFamily: isActive ? Typography.semibold : Typography.body,
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      <FlatList
        contentContainerStyle={{
          gap: Sizes.sm,
          paddingHorizontal: Sizes.sm,
          paddingVertical: Sizes.sm,
        }}
        data={filteredOrders}
        keyExtractor={(item: any, index) => (item?._id || "") + index}
        renderItem={({ item }: { item: any }) => {
          const carts = item?.items ?? [];
          const totalQuantity = carts.reduce(
            (sum: number, it: any) => sum + (it?.quantity ?? 0),
            0
          );

          return (
            <View
              style={[{
                backgroundColor: Colors.Surface,
                padding: Sizes.sm,
                borderRadius: Radius.lg,
                gap: Sizes.sm,
                borderWidth: 1,
                borderColor: Colors.Border,
              }, Shadows.card]}
            >
              <Text>
                Ngày đặt đơn:{" "}
                {item?.createdAt
                  ? dayjs(item.createdAt).format("DD/MM/YYYY HH:mm")
                  : "--"}
              </Text>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: Sizes.sm,
                  justifyContent: "space-between",
                }}
              >
                <View style={{ width: "70%" }}>
                  <FlatList
                    horizontal
                    data={carts}
                    keyExtractor={(it: any, id) => (it?._id || "") + id}
                    renderItem={({ item: cart }: { item: any }) => {
                      const product = cart?.productId;

                      const firstImage = Array.isArray(product?.images) ? product.images[0] : product?.images;
                      const imageUri = firstImage
                        ? firstImage.startsWith("http")
                          ? firstImage
                          : `${BASE_URL_BE}/${firstImage}`
                        : null;

                      return (
                        <View style={{ width: Sizes.wpx(80), marginRight: Sizes.xs }}>
                          <View
                            style={{
                              width: Sizes.wpx(80),
                              height: Sizes.wpx(80),
                              borderRadius: Radius.md,
                              backgroundColor: Colors.SurfaceMuted,
                              overflow: "hidden",
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            {imageUri ? (
                              <Image
                                source={{ uri: imageUri }}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  resizeMode: "cover",
                                }}
                              />
                            ) : (
                              <Icon
                                type="ion"
                                name="image-outline"
                                size={Sizes.lg}
                              color={Colors.TextMuted}
                              />
                            )}
                          </View>
                          <Text 
                            numberOfLines={2} 
                            style={{ 
                              fontSize: Sizes.wpx(12), 
                              marginTop: Sizes["3xs"],
                              textAlign: 'center',
                              width: '100%'
                            }}
                          >
                            {product?.name || cart?.name || "Sản phẩm"}
                          </Text>
                        </View>
                      );
                    }}
                    contentContainerStyle={{ paddingRight: Sizes.sm }}
                    showsHorizontalScrollIndicator={false}
                  />
                </View>

                <View>
                  <Text style={{ textAlign: "right", color: Colors.Secondary, fontFamily: Typography.bold }}>
                    {formatVND(item?.total ?? 0)}đ
                  </Text>
                  <Text style={{ textAlign: "right" }}>
                    {totalQuantity} món
                  </Text>
                </View>
              </View>

              <View
                style={{
                  borderBottomWidth: 1,
                  borderBlockColor: Colors.Border,
                }}
              />

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text>
                  {list_status.find((st) => st.key.toLowerCase() === String(item?.status).toLowerCase())?.label}
                </Text>

                <View style={{ flexDirection: "row", gap: Sizes.sm, alignItems: "center" }}>
                  {String(item?.status).toLowerCase() === "pending" && (
                    <TouchableOpacity
                      onPress={async () => {
                          Alert.alert("Xác nhận", "Bạn có chắc muốn hủy đơn hàng này?", [
                            { text: "Không", style: "cancel" },
                            {
                              text: "Hủy đơn",
                              style: "destructive",
                              onPress: async () => {
                                try {
                                  await REQUEST_API.cancelOrder(item._id);
                                  refetch();
                                  Alert.alert("Thành công", "Đã hủy đơn hàng");
                                } catch (e: any) {
                                  Alert.alert("Lỗi", e?.response?.data?.message || "Không thể hủy đơn hàng");
                                }
                              }
                            }
                          ]);
                      }}
                      style={{
                        paddingHorizontal: Sizes.md,
                        paddingVertical: Sizes["2xs"],
                        borderWidth: 1,
                        borderColor: Colors.Primary,
                        borderRadius: Sizes.xs,
                      }}
                    >
                      <Text style={{ color: Colors.Primary }}>Hủy đơn</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Xem chi tiết đơn hàng"
                    onPress={() =>
                      router.push({
                        pathname: "/orders/[orderId]",
                        params: { orderId: item?._id },
                      })
                    }
                    style={{
                      backgroundColor: Colors.Primary,
                      minHeight: 44,
                      justifyContent: "center",
                      borderRadius: Radius.md,
                      paddingHorizontal: Sizes.md,
                      paddingVertical: Sizes["2xs"],
                    }}
                  >
                    <Text style={{ color: Colors.OnPrimary, fontFamily: Typography.semibold }}>Chi tiết</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={renderemptyComponent}
        refreshing={isFetching}
        onRefresh={handleRefetch}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.Background },
});
