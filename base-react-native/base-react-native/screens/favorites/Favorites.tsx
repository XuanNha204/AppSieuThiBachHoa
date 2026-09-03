import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import React, { useCallback } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { TProduct } from "@/utils/api/request";
import { Colors, Radius, Sizes, Typography } from "@/utils";
import { Icon } from "@/elements";
import { EmptyFavorites } from "@/components/ui/EmptyState";
import { HomeSkeleton } from "@/components/ui/Skeleton";
import { HomeProductItem } from "../home/items/HomeProductItem";
import { showToast } from "@/components/ui/Toast";
import { useAccount } from "@/screens/account/modules/useAccount";
import { useFavorites } from "./modules/useFavorites";

type TRow = TProduct[];

export function Favorites() {
  const { data: account } = useAccount();
  const { favorites, isFetching, refetch, isFavorite, toggleFavorite } =
    useFavorites(account?._id);

  const rows = React.useMemo<TRow[]>(() => {
    const chunks: TRow[] = [];
    for (let i = 0; i < favorites.length; i += 2) {
      chunks.push(favorites.slice(i, i + 2));
    }
    return chunks;
  }, [favorites]);

  const handleAddToCartSuccess = useCallback(() => {
    showToast("Đã thêm vào giỏ hàng", "success");
  }, []);

  if (isFetching) {
    return (
      <View style={styles.container}>
        <HomeSkeleton />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Icon
            type="ion"
            name="chevron-back"
            size={22}
            color={Colors.Primary}
          />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Yêu thích</Text>
          <Text style={styles.headerCount}>{favorites.length} sản phẩm</Text>
        </View>
        <View style={styles.countBadge}>
          <Icon type="ion" name="heart" size={20} color={Colors.Primary} />
        </View>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item, index) => (item?.[0]?._id ?? "row") + index}
        renderItem={({ item }) => (
          <View style={styles.row}>
            {item.map((product) => (
              <HomeProductItem
                key={product._id}
                product={product}
                onAddToCartSuccess={handleAddToCartSuccess}
                showFavoriteToggle
                isFavorite={isFavorite(product._id)}
                onFavoriteToggle={() => toggleFavorite(product)}
              />
            ))}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: Sizes.xs }} />}
        contentContainerStyle={{
          paddingBottom: Sizes.lg,
          paddingHorizontal: Sizes.sm,
        }}
        refreshing={isFetching}
        onRefresh={() => void refetch()}
        ListEmptyComponent={
          <EmptyFavorites onExplore={() => router.push("/")} />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.Background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: Sizes.xl * 2,
    paddingBottom: Sizes.sm,
    paddingHorizontal: Sizes.sm,
    backgroundColor: Colors.Surface,
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: { flex: 1, alignItems: "center" },
  headerTitle: {
    fontSize: 22,
    fontFamily: Typography.heading,
    color: Colors.Text,
  },
  headerCount: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.TextMuted,
    fontFamily: Typography.medium,
  },
  countBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.PrimarySoft,
  },
  row: { flexDirection: "row", gap: Sizes.xs },
});
