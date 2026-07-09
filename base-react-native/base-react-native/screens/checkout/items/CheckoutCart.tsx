import { useCarts } from "@/screens/home/modules/useCarts";
import { BASE_URL_BE, Colors, Sizes } from "@/utils";
import { formatVND } from "@/utils/helpers";
import { Image, StyleSheet, Text, View } from "react-native";

export function CheckoutCart() {
  const { data: carts } = useCarts();
  return (
    <View style={styles.container}>
      <Text style={{ fontSize: Sizes.wpx(16) }}>Tóm tắt đơn</Text>
      {carts?.items?.map((cart) => {
        const product = cart.productId;
        return (
          <View
            key={cart._id}
            style={{
              flexDirection: "row",
              gap: Sizes.xs,
            }}
          >
            <Image
              source={{
                uri: (Array.isArray(product.images) ? product.images[0] : product.images)
                  ? (product.images[0]?.startsWith('http')
                    ? product.images[0]
                    : `${BASE_URL_BE}/${product.images[0]}`)
                  : undefined
              }}
              style={{
                width: Sizes.wpx(48),
                height: Sizes.wpx(48),
                borderRadius: Sizes.xs,
                objectFit: "cover",
              }}
            />
            <Text style={{ flex: 1 }}>
              {cart.quantity} x {product.name}
            </Text>
            <Text>{formatVND(cart.quantity * product.price)}đ</Text>
          </View>
        );
      })}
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
});
