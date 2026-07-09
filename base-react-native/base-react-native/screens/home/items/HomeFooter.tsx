import { Icon } from "@/elements";
import { Colors, Sizes } from "@/utils";
import { formatVND } from "@/utils/helpers";
import { useCallback } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useCarts } from "../modules/useCarts";
import { cartBottomSheetModalRef } from "./HomeCart";

export function HomeFooter({ bottomOffset = 60 }: { bottomOffset?: number }) {
  const { data } = useCarts();
  const carts = data?.items;

  const totalCarts = (carts ?? []).reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const totalPrice = (carts ?? []).reduce((sum, item) => {
    return sum + item.quantity * (item.productId?.price || 0);
  }, 0);

  const handlePresentModalPress = useCallback(() => {
    cartBottomSheetModalRef.current?.present();
  }, []);

  if (totalCarts === 0) return null;

  return (
    <View style={[styles.wrapper, { bottom: bottomOffset }]}>
      <View style={styles.bar}>
        <View style={styles.leftSection}>
          <View style={styles.iconContainer}>
            <Icon
              type="material"
              name="shopping-cart"
              size={Sizes.xl}
              color="#fff"
            />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {totalCarts > 99 ? "99+" : totalCarts}
              </Text>
            </View>
          </View>

          <View style={styles.priceSection}>
            <Text style={styles.priceLabel}>Tổng tiền</Text>
            <Text style={styles.priceValue}>
              {formatVND(totalPrice)}
              <Text style={styles.priceCurrency}>đ</Text>
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handlePresentModalPress}
          activeOpacity={0.85}
          style={styles.ctaButton}
        >
          <Icon
            type="ion"
            name="cart-outline"
            size={Sizes.wpx(18)}
            color="#fff"
          />
          <Text style={styles.ctaText}>Xem giỏ hàng</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingHorizontal: Sizes.md,
    paddingBottom: Sizes.sm,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1A1A1A",
    borderRadius: Sizes.md,
    paddingLeft: Sizes.sm,
    paddingRight: Sizes.xs,
    paddingVertical: Sizes.sm,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    position: "relative",
    marginRight: Sizes.sm,
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.Primary,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
  },
  priceSection: {
    flex: 1,
  },
  priceLabel: {
    fontSize: 11,
    color: "#9E9E9E",
    fontWeight: "500",
  },
  priceValue: {
    fontSize: Sizes.wpx(17),
    fontWeight: "800",
    color: "#FF6A3D",
  },
  priceCurrency: {
    fontSize: Sizes.wpx(13),
    fontWeight: "600",
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.Primary,
    borderRadius: Sizes.sm,
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes.sm,
    gap: 4,
    shadowColor: Colors.Primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  ctaText: {
    color: "#fff",
    fontSize: Sizes.wpx(14),
    fontWeight: "700",
  },
});
