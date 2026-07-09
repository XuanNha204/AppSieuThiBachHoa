import { Icon } from "@/elements";
import { BASE_URL_BE, Colors, SCREEN_WIDTH, Sizes } from "@/utils";
import { TProduct } from "@/utils/api/request";
import { formatVND } from "@/utils/helpers";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAddToCart } from "../modules/useAddToCart";

const HORIZONTAL_PADDING = Sizes.md;
const GAP = Sizes.sm;
const NUM_COLUMNS = 2;
const ITEM_WIDTH =
  (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP) / NUM_COLUMNS;
const CARD_BORDER_RADIUS = Sizes.md;
const IMAGE_HEIGHT = ITEM_WIDTH;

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

  return (
    <View style={[styles.card, isOutOfStock && styles.cardDisabled]}>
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
        {showFavoriteToggle && (
          <TouchableOpacity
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
          <Text style={styles.unit}>/{unit}</Text>
        </Text>

        {/* Mô tả ngắn */}
        <Text style={styles.description} numberOfLines={1}>
          {(product as any).description
            ? (product as any).description
            : "Sản phẩm tươi ngon, chất lượng"}
        </Text>

        {/* Row: Nút + và SL */}
        <View style={styles.bottomRow}>
          <TouchableOpacity
            disabled={isOutOfStock}
            onPress={() => handleAddProduct(product)}
            activeOpacity={0.75}
            style={[
              styles.addButton,
              isOutOfStock && styles.addButtonDisabled,
            ]}
          >
            <Icon
              type="entypo"
              name="plus"
              size={Sizes.md}
              color="#fff"
            />
          </TouchableOpacity>

          <View style={styles.stockContainer}>
            <Text style={styles.stockText}>SL: {product.stock}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: ITEM_WIDTH,
    backgroundColor: "#FFFFFF",
    borderRadius: CARD_BORDER_RADIUS,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: GAP,
  },
  cardDisabled: {
    opacity: 0.7,
  },
  imageContainer: {
    width: "100%",
    height: IMAGE_HEIGHT,
    backgroundColor: "#F5F5F5",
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
  heartBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    alignItems: "center",
  },
  infoContainer: {
    padding: Sizes.sm,
  },
  name: {
    fontSize: Sizes.wpx(14),
    fontWeight: "600",
    color: "#212121",
    lineHeight: Sizes.wpx(19),
    marginBottom: 4,
  },
  price: {
    fontSize: Sizes.wpx(15),
    fontWeight: "700",
    color: Colors.Primary,
    marginBottom: 2,
  },
  unit: {
    fontSize: Sizes.wpx(12),
    fontWeight: "400",
    color: "#757575",
  },
  description: {
    fontSize: Sizes.wpx(12),
    color: "#9E9E9E",
    marginBottom: Sizes.xs,
    lineHeight: Sizes.wpx(16),
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  addButton: {
    width: Sizes.wpx(36),
    height: Sizes.wpx(36),
    borderRadius: Sizes.wpx(18),
    backgroundColor: Colors.Primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: Colors.Primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  addButtonDisabled: {
    backgroundColor: "#BDBDBD",
    shadowOpacity: 0,
  },
  stockContainer: {
    flex: 1,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingRight: 4,
  },
  stockText: {
    fontSize: Sizes.wpx(12),
    fontWeight: "500",
    color: "#757575",
  },
});
