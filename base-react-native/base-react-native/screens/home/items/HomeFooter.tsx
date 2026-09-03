import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { formatVND } from "@/utils/helpers";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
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
      <View style={[styles.bar, Shadows.floating]}>
        <View style={styles.leftSection}>
          <View style={styles.iconContainer}>
            <Icon
              type="material"
              name="shopping-cart"
              size={Sizes.xl}
              color={Colors.OnPrimary}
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
          accessibilityRole="button"
          accessibilityLabel="Xem giỏ hàng"
          onPress={handlePresentModalPress}
          activeOpacity={0.85}
          style={styles.ctaButton}
        >
          <Icon
            type="material"
            name="shopping-cart"
            size={Sizes.wpx(18)}
            color={Colors.OnPrimary}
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
    backgroundColor: Colors.Primary,
    borderRadius: Radius.lg,
    paddingLeft: Sizes.sm,
    paddingRight: Sizes.xs,
    paddingVertical: Sizes.sm,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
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
    backgroundColor: Colors.Accent,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  badgeText: {
    color: Colors.OnPrimary,
    fontSize: 10,
    fontWeight: "800",
  },
  priceSection: {
    flex: 1,
  },
  priceLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.72)",
    fontFamily: Typography.medium,
  },
  priceValue: {
    fontSize: Sizes.wpx(17),
    fontFamily: Typography.bold,
    color: "#F5C66A",
  },
  priceCurrency: {
    fontSize: Sizes.wpx(13),
    fontWeight: "600",
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    backgroundColor: Colors.Secondary,
    borderRadius: Radius.md,
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes.sm,
    gap: 4,
    shadowColor: Colors.Secondary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  ctaText: {
    color: Colors.OnPrimary,
    fontSize: Sizes.wpx(14),
    fontFamily: Typography.semibold,
  },
});
