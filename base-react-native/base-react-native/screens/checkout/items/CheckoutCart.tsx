import { Text } from "@/components/ui/LocalizedText";
import { useCarts } from "@/screens/home/modules/useCarts";
import { BASE_URL_BE, Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { formatVND } from "@/utils/helpers";
import { Image, StyleSheet, View } from "react-native";

export function CheckoutCart() {
  const { data: carts } = useCarts();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tóm tắt đơn</Text>
      {carts?.items?.map((cart) => {
        const product = cart.productId;
        return (
          <View
            key={cart._id}
            style={styles.row}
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
                borderRadius: Radius.sm,
                objectFit: "cover",
              }}
            />
            <Text style={styles.productName}>
              {cart.quantity} x {product.name}
            </Text>
            <Text style={styles.price}>{formatVND(cart.quantity * product.price)}đ</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.Surface,
    padding: Sizes.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.Border,
    gap: Sizes.sm,
    ...Shadows.soft,
  },
  title: { color: Colors.Text, fontFamily: Typography.heading, fontSize: Sizes.wpx(18) },
  row: { flexDirection: "row", alignItems: "center", gap: Sizes.sm },
  productName: { flex: 1, color: Colors.Text, fontFamily: Typography.body, fontSize: 14, lineHeight: 20 },
  price: { color: Colors.Primary, fontFamily: Typography.semibold, fontSize: 14 },
});
