import React, { useCallback } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import { Colors, Radius, Sizes, Typography } from "@/utils";
import { Icon } from "@/elements";
import { EmptyFavorites } from "@/components/ui/EmptyState";
import { HomeSkeleton } from "@/components/ui/Skeleton";
import { HomeProductItem } from "../home/items/HomeProductItem";
import { showToast } from "@/components/ui/Toast";
import { useAccount } from "@/screens/account/modules/useAccount";

type TRow = TProduct[];

export function Favorites() {
  const queryClient = useQueryClient();
  const { data: account } = useAccount();

  const { data: favorites = [], isFetching } = useQuery({
    queryKey: ["favorites"],
    queryFn: () => REQUEST_API.getFavorites(),
    enabled: !!account,
  });

  const toggleMutation = useMutation({
    mutationFn: (productId: string) => REQUEST_API.toggleFavorite(productId),
    onSuccess: (res) => {
      if (res.removed) {
        showToast("Đã xóa khỏi yêu thích", "success");
      } else {
        showToast("Đã thêm vào yêu thích", "success");
      }
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
    onError: () => {
      showToast("Có lỗi xảy ra", "error");
    },
  });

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
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={styles.backBtn}>
          <Icon type="ion" name="chevron-back" size={22} color={Colors.Primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Yêu thích</Text>
        <View style={styles.backBtn} />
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
                onFavoriteToggle={() => toggleMutation.mutate(product._id)}
              />
            ))}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: Sizes.xs }} />}
        contentContainerStyle={{ paddingBottom: Sizes.lg, paddingHorizontal: Sizes.sm }}
        refreshing={isFetching}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ["favorites"] })}
        ListEmptyComponent={<EmptyFavorites onExplore={() => router.push("/")} />}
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
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 22, fontFamily: Typography.heading, color: Colors.Text },
  row: { flexDirection: "row", gap: Sizes.xs },
});
