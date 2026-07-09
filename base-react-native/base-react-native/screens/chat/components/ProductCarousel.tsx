import { TProduct } from "@/utils/api/request";
import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { ProductCard } from "./ProductCard";

type ProductWithFlags = TProduct & { lowStock?: boolean; cheapPrice?: boolean };

type Props = {
  products: ProductWithFlags[];
};

export function ProductCarousel({ products }: Props) {
  if (!products?.length) return null;

  return (
    <View style={styles.wrapper}>
      <FlatList
        data={products}
        keyExtractor={(item) => item._id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <ProductCard product={item} />}
        snapToInterval={188} // card width (180) + gap (8)
        decelerationRate="fast"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 8,
    marginBottom: 4,
  },
  list: {
    gap: 8,
    paddingRight: 12,
  },
});
