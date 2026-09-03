import { Text } from "@/components/ui/LocalizedText";
import { useCarts } from "@/screens/home/modules/useCarts";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { formatVND } from "@/utils/helpers";
import { useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { TCheckoutForm } from "../Checkout";
import { usePromotion } from "../modules/usePromotion";

export function CheckoutDetail() {
  const { data } = useCarts();
  const { data: promotions } = usePromotion();
  const promotionCode = useWatch<TCheckoutForm>({ name: "promotionCode" });

  const activePromotion = promotions.activePromotions?.find(
    (item) => item.code === promotionCode
  );

  const carts = data?.items;

  const totalCarts = (carts ?? []).reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const totalPrice = (carts ?? []).reduce((sum, item) => {
    return sum + item.quantity * (item.productId?.price || 0);
  }, 0);

  const promotionPrice = !activePromotion
    ? 0
    : activePromotion.discountType === "fixed"
    ? activePromotion.discountValue
    : totalPrice * (activePromotion.discountValue / 100);


  return (
    <View style={styles.container}>
      <Text style={styles.title}>Chi tiết thanh toán</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: Colors.Placeholder_input }}>
          Tổng giá món ({totalCarts} món)
        </Text>
        <Text style={{ color: Colors.Placeholder_input }}>
          {formatVND(totalPrice)}đ
        </Text>
      </View>
      {promotionPrice > 0 && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: Colors.Placeholder_input }}>Mã khuyến mãi</Text>
          <Text style={{ color: Colors.Placeholder_input }}>
            {formatVND(promotionPrice)}đ
          </Text>
        </View>
      )}

      <View
        style={{
          borderBottomWidth: 1,
          borderBlockColor: Colors.Border,
        }}
      ></View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text
          style={{ color: Colors.Placeholder_input, fontSize: Sizes.wpx(16) }}
        >
          Tổng thanh toán
        </Text>
        <Text style={{ color: Colors.Primary, fontSize: Sizes.wpx(16) }}>
          {formatVND(totalPrice - promotionPrice)}đ
        </Text>
      </View>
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
});
