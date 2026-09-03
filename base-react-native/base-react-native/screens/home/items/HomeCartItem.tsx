import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { BASE_URL_BE, Colors, Sizes } from "@/utils";
import { TProduct } from "@/utils/api/request";
import { formatVND } from "@/utils/helpers";
import React from "react";
import { Image, View } from "react-native";
import { useCartMutations } from "../modules/useCartMutations";

type Props = {
  cart: {
    productId: TProduct;
    quantity: number;
    _id: string;
    createdAt: Date;
    updatedAt: Date;
  };
};

export function HomeCartItem({ cart }: Props) {
  const product = cart?.productId;

  const { updateQty, removeItem } = useCartMutations();

  if (!product) return null;

  const handleAddProduct = () => {
    updateQty.mutate({ productId: product._id, quantity: cart.quantity + 1 });
  };

  const handleDecreaseProduct = () => {
    if (cart.quantity <= 1) {
      removeItem.mutate(product._id);
      return;
    }
    updateQty.mutate({ productId: product._id, quantity: cart.quantity - 1 });
  };

  const handleDeleteCartItem = (productId: string) => {
    removeItem.mutate(productId);
  };

  const imagePath =
    Array.isArray(product?.images) ? product.images?.[0] : undefined;

  const imageUri = imagePath
    ? imagePath.startsWith("http")
      ? imagePath
      : `${BASE_URL_BE}/${imagePath}`
    : null;

  const disabled = updateQty.isPending || removeItem.isPending;

  return (
    <View
      style={{
        paddingVertical: Sizes.xs,
        borderBottomWidth: 1,
        borderBlockColor: Colors.Border,
        flexDirection: "row",
        gap: Sizes.xs,
        alignItems: "center",
        opacity: disabled ? 0.7 : 1,
      }}
    >
      {/* IMAGE */}
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={{
            width: Sizes.wpx(80),
            height: Sizes.wpx(80),
            borderRadius: Sizes.xs,
            resizeMode: "cover",
          }}
        />
      ) : (
        <View
          style={{
            width: Sizes.wpx(80),
            height: Sizes.wpx(80),
            borderRadius: Sizes.xs,
            backgroundColor: "#eee",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Icon
            type="ion"
            name="image-outline"
            size={Sizes.lg}
            color="#999"
          />
        </View>
      )}

      {/* INFO */}
      <View style={{ flex: 1, paddingTop: Sizes["2xs"] }}>
        <Text style={{ fontSize: Sizes.wpx(16) }}>{product.name}</Text>
        <Text>
          <Text>{formatVND(product.price)}đ</Text>/
          <Text style={{ fontSize: Sizes.sm }}>{(product as any).unit || "kg"}</Text>
        </Text>
        <Text style={{ color: Colors.Primary }}>SL: {cart.quantity}</Text>
      </View>

      {/* ACTIONS */}
      <View style={{ flexDirection: "row", gap: Sizes.xs }}>
        {/* - */}
        <TouchableOpacity
          disabled={disabled}
          onPress={handleDecreaseProduct}
          style={btnStyle}
        >
          <Icon type="entypo" name="minus" size={Sizes.lg} color="#fff" />
        </TouchableOpacity>

        {/* + */}
        <TouchableOpacity
          disabled={disabled}
          onPress={handleAddProduct}
          style={btnStyle}
        >
          <Icon type="entypo" name="plus" size={Sizes.lg} color="#fff" />
        </TouchableOpacity>

        {/* trash */}
        <TouchableOpacity
          disabled={disabled}
          onPress={() => handleDeleteCartItem(product._id)}
          style={btnStyle}
        >
          <Icon type="evil" name="trash" size={Sizes.lg} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const btnStyle = {
  backgroundColor: Colors.Primary,
  width: Sizes.wpx(30),
  height: Sizes.wpx(30),
  justifyContent: "center" as const,
  alignItems: "center" as const,
  borderRadius: Sizes.wpx(4),
  marginTop: Sizes["2xs"],
};
