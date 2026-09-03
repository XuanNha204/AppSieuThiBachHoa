import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { list_status } from "@/screens/order/Order";
import { BASE_URL_BE, Colors, Radius, Shadows, Sizes } from "@/utils";
import { formatVND } from "@/utils/helpers";
import { Image, StyleSheet, View } from "react-native";
import { useOrderById } from "../modues/useOrderById";

export function OrderDetailCart() {
  const { data: order } = useOrderById();
  const carts = order?.items;
  const totalQuantity = (carts ?? []).reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  return (
    <View style={styles.container}>
      <View style={{ gap: Sizes.xs }}>
        <Text style={{ fontSize: Sizes.wpx(14) }}>Tóm tắt đơn hàng</Text>
        {carts?.map((cart) => {
          const product = cart.productId as any;
          
          // ✅ Fallback if product is deleted
          const productName = product?.name || "Sản phẩm đã gỡ bỏ";
          const firstImage = Array.isArray(product?.images) ? product.images[0] : product?.images;
          
          const imageUri = firstImage
            ? firstImage.startsWith("http")
              ? firstImage
              : `${BASE_URL_BE}/${firstImage}`
            : null;

          return (
            <View
              key={cart._id}
              style={{
                flexDirection: "row",
                gap: Sizes.xs,
                alignItems: "center",
              }}
            >
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={{
                    width: Sizes.wpx(48),
                    height: Sizes.wpx(48),
                    borderRadius: Radius.sm,
                    objectFit: "cover",
                  }}
                />
              ) : (
                <View 
                  style={{ 
                    width: Sizes.wpx(48), 
                    height: Sizes.wpx(48), 
                    borderRadius: Radius.sm, 
                    backgroundColor: Colors.SurfaceMuted,
                    justifyContent: "center",
                    alignItems: "center"
                  }} 
                >
                  <Icon type="ion" name="image-outline" size={Sizes.md} color="#999" />
                </View>
              )}
              <Text style={{ flex: 1 }}>
                {cart.quantity} x {productName}
              </Text>
              <Text>{formatVND(cart.quantity * cart.price)}đ</Text>
            </View>
          );
        })}
      </View>
      <View style={{ gap: Sizes.xs }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ fontSize: Sizes.wpx(16) }}>
            Tổng ({totalQuantity} món)
          </Text>
          <Text style={{ fontSize: Sizes.wpx(16) }}>
            {formatVND(order?.total)}đ
          </Text>
        </View>
        {(order?.discountAmount as number) > 0 && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text>Giảm giá</Text>
            <Text>{formatVND(order?.discountAmount)}đ</Text>
          </View>
        )}
        <View
          style={{ borderBottomWidth: 1, borderBlockColor: Colors.Border }}
        ></View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text>
            {list_status?.find((s) => s.key.toLowerCase() === String(order?.status).toLowerCase())?.label}
          </Text>
          <Text
            style={{
              fontSize: Sizes.wpx(16),
              fontWeight: "700",
              color: Colors.Primary,
            }}
          >
            {formatVND(order?.total)}đ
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
    gap: Sizes.md,
  },
});
