import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { BASE_URL_BE, Colors, Radius, SCREEN_WIDTH, Shadows, Sizes, Typography } from "@/utils";
import { getCategoryLabel } from "@/constants/category";
import { TProduct } from "@/utils/api/request";
import { formatVND } from "@/utils/helpers";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useAddToCart } from "../modules/useAddToCart";

const HORIZONTAL_PADDING = Sizes.md;
const GAP = Sizes.sm;
const NUM_COLUMNS = 2;
const ITEM_WIDTH =
  (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP) / NUM_COLUMNS;
const CARD_BORDER_RADIUS = Radius.md;
const IMAGE_HEIGHT = ITEM_WIDTH * 0.82;

type Props = {
  product: TProduct;
  onAddToCartSuccess?: () => void;
  showFavoriteToggle?: boolean;
  isFavorite?: boolean;
  onFavoriteToggle?: () => void;
};

export function HomeProductItem({
  product,
  onAddToCartSuccess,
  showFavoriteToggle,
  isFavorite,
  onFavoriteToggle,
}: Props) {
  const { mutate: addToCart } = useAddToCart();

  const handleAddProduct = (p: TProduct) => {
    addToCart(
      { product: p, quantity: 1 },
      {
        onSuccess: () => {
          onAddToCartSuccess?.();
        },
      } as any
    );
  };

  const imageUri = product.images?.[0]?.startsWith("http")
    ? product.images[0]
    : `${BASE_URL_BE}/${product.images?.[0]}`;

  const unit = (product as any).unit || "kg";
  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;
  const rawDescription = product.description?.trim();
  const description =
    rawDescription && rawDescription.toLocaleLowerCase("vi-VN") !== product.name.trim().toLocaleLowerCase("vi-VN")
      ? rawDescription
      : getCategoryLabel(product.category);

  return (
    <View style={[styles.card, Shadows.card, isOutOfStock && styles.cardDisabled]}>
      {/* ẢNH SẢN PHẨM */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          contentFit="cover"
          transition={200}
        />
        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <Text style={styles.outOfStockText}>Hết hàng</Text>
          </View>
        )}
        {isLowStock && (
          <View style={styles.lowStockBadge}>
            <Text style={styles.lowStockText}>Còn {product.stock}</Text>
          </View>
        )}
        {showFavoriteToggle && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? `Bỏ yêu thích ${product.name}` : `Yêu thích ${product.name}`}
            style={styles.heartBtn}
            onPress={onFavoriteToggle}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon
              type="ion"
              name={isFavorite ? "heart" : "heart-outline"}
              size={22}
              color={isFavorite ? Colors.Primary : "#fff"}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* THÔNG TIN SẢN PHẨM */}
      <View style={styles.infoContainer}>
        {/* Tên sản phẩm */}
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>

        {/* Giá */}
        <Text style={styles.price}>
          {formatVND(product.price)}
          <Text style={styles.priceCurrency}>đ</Text>
          <Text style={styles.unit}> / {unit}</Text>
        </Text>

        {/* Mô tả ngắn */}
        <Text style={styles.description} numberOfLines={1}>
          {description}
        </Text>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Thêm ${product.name} vào giỏ hàng`}
          disabled={isOutOfStock}
          onPress={() => handleAddProduct(product)}
          activeOpacity={0.75}
          style={[
            styles.addButton,
            isOutOfStock && styles.addButtonDisabled,
          ]}
        >
          <Icon
            type="material"
            name={isOutOfStock ? "block" : "add-shopping-cart"}
            size={Sizes.lg}
            color={Colors.OnPrimary}
          />
          <Text style={styles.addButtonText}>
            {isOutOfStock ? "Hết hàng" : "Thêm"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: ITEM_WIDTH,
    backgroundColor: Colors.Surface,
    borderRadius: CARD_BORDER_RADIUS,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.Border,
  },
  cardDisabled: {
    opacity: 0.7,
  },
  imageContainer: {
    width: "100%",
    height: IMAGE_HEIGHT,
    backgroundColor: Colors.SurfaceMuted,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  outOfStockOverlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  outOfStockText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    overflow: "hidden",
  },
  lowStockBadge: {
    position: "absolute",
    top: Sizes.xs,
    left: Sizes.xs,
    minHeight: 28,
    justifyContent: "center",
    paddingHorizontal: Sizes.xs,
    borderRadius: Radius.pill,
    backgroundColor: Colors.WarningBg,
    borderWidth: 1,
    borderColor: "rgba(168,93,19,0.22)",
  },
  lowStockText: {
    color: Colors.Warning,
    fontSize: Sizes.wpx(11),
    fontFamily: Typography.semibold,
  },
  heartBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(16,41,31,0.48)",
    justifyContent: "center",
    alignItems: "center",
  },
  infoContainer: {
    padding: Sizes.sm,
  },
  name: {
    fontSize: Sizes.wpx(14),
    fontFamily: Typography.semibold,
    color: Colors.Text,
    lineHeight: Sizes.wpx(19),
    marginBottom: 4,
    minHeight: Sizes.wpx(38),
  },
  price: {
    fontSize: Sizes.wpx(15),
    fontFamily: Typography.bold,
    color: Colors.Secondary,
    marginBottom: 2,
  },
  priceCurrency: {
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.bold,
    color: Colors.Secondary,
  },
  unit: {
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.body,
    color: Colors.TextMuted,
  },
  description: {
    fontSize: Sizes.wpx(12),
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    marginBottom: Sizes.xs,
    lineHeight: Sizes.wpx(16),
  },
  addButton: {
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.Primary,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: Sizes.xs,
    ...Shadows.soft,
  },
  addButtonDisabled: {
    backgroundColor: Colors.TextMuted,
    shadowOpacity: 0,
  },
  addButtonText: {
    color: Colors.OnPrimary,
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.semibold,
  },
});
