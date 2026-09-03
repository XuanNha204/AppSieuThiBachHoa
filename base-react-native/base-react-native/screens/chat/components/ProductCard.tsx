import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { BASE_URL_BE, Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import { formatVND } from "@/utils/helpers";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

type ProductWithFlags = TProduct & { lowStock?: boolean; cheapPrice?: boolean };

type Props = {
  product: ProductWithFlags;
};

export function ProductCard({ product }: Props) {
  const [adding, setAdding] = useState(false);

  const imageUri = product.images?.[0]?.startsWith("http")
    ? product.images[0]
    : `${BASE_URL_BE}/${product.images?.[0]}`;

  const unit = product.unit || "kg";
  const isOutOfStock = product.stock <= 0;

  const handleAddToCart = async () => {
    if (adding || isOutOfStock) return;
    setAdding(true);
    try {
      await REQUEST_API.addProductToCart({ productId: product._id, quantity: 1 });
    } catch (e) {
      console.log("Add to cart error:", e);
    } finally {
      setAdding(false);
    }
  };

  const handleViewProduct = () => {
    router.push({ pathname: "/search", params: { q: product.name } } as any);
  };

  return (
    <View style={[styles.card, isOutOfStock && styles.cardDisabled]}>
      {/* Image */}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Xem sản phẩm ${product.name}`} onPress={handleViewProduct} activeOpacity={0.85}>
        <View style={styles.imageBox}>
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
          {/* Badges */}
          {product.lowStock && !isOutOfStock && (
            <View style={styles.badgeLowStock}>
              <Icon type="feather" name="alert-triangle" size={12} color={Colors.Warning} />
              <Text style={styles.badgeText}>Sắp hết</Text>
            </View>
          )}
          {product.cheapPrice && (
            <View style={styles.badgeCheap}>
              <Icon type="feather" name="zap" size={12} color={Colors.Secondary} />
              <Text style={styles.badgeText}>Giá tốt</Text>
            </View>
          )}
          {isOutOfStock && (
            <View style={styles.outOfStockOverlay}>
              <Text style={styles.outOfStockText}>Hết hàng</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
        <Text style={styles.price}>
          {formatVND(product.price)}
          <Text style={styles.unit}>/{unit}</Text>
        </Text>
        {product.description ? (
          <Text style={styles.desc} numberOfLines={1}>{product.description}</Text>
        ) : null}

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.viewBtn}
            onPress={handleViewProduct}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Xem sản phẩm ${product.name}`}
          >
            <Icon type="feather" name="eye" size={14} color={Colors.Primary} />
            <Text style={styles.viewBtnText}>Xem SP</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.cartBtn, isOutOfStock && styles.cartBtnDisabled]}
            onPress={handleAddToCart}
            disabled={isOutOfStock || adding}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Thêm ${product.name} vào giỏ hàng`}
          >
            {adding ? (
              <ActivityIndicator size="small" color={Colors.OnPrimary} />
            ) : (
              <>
                <Icon type="ion" name="cart-outline" size={16} color={Colors.OnPrimary} />
                <Text style={styles.cartBtnText}>Thêm</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const CARD_WIDTH = 180;

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.Border,
    ...Shadows.soft,
  },
  cardDisabled: {
    opacity: 0.6,
  },
  imageBox: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 0.75,
    backgroundColor: Colors.SurfaceMuted,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  badgeLowStock: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: Colors.WarningBg,
    borderRadius: Radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  badgeCheap: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: Colors.ErrorBg,
    borderRadius: Radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: Typography.bold,
    color: Colors.Text,
  },
  outOfStockOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  outOfStockText: {
    color: Colors.OnPrimary,
    fontFamily: Typography.bold,
    fontSize: 13,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    overflow: "hidden",
  },
  info: {
    padding: 10,
  },
  name: {
    fontSize: 13,
    fontFamily: Typography.semibold,
    color: Colors.Text,
    lineHeight: 18,
    marginBottom: 3,
  },
  price: {
    fontSize: 14,
    fontFamily: Typography.bold,
    color: Colors.Secondary,
    marginBottom: 2,
  },
  unit: {
    fontSize: 11,
    fontFamily: Typography.body,
    color: Colors.TextMuted,
  },
  desc: {
    fontSize: 11,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    marginBottom: 6,
  },
  actions: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  viewBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 44,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.Primary,
  },
  viewBtnText: {
    fontSize: 12,
    color: Colors.Primary,
    fontFamily: Typography.semibold,
  },
  cartBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 44,
    paddingVertical: 6,
    borderRadius: Radius.md,
    backgroundColor: Colors.Primary,
  },
  cartBtnDisabled: {
    backgroundColor: Colors.Border,
  },
  cartBtnText: {
    fontSize: 12,
    color: Colors.OnPrimary,
    fontFamily: Typography.semibold,
  },
});
