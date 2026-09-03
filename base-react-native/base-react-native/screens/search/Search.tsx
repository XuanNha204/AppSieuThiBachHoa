import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Icon, Input } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { TProduct } from "@/utils/api/request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { FlatList, StyleSheet, View } from "react-native";
import { HomeProductItem } from "../home/items/HomeProductItem";
import {
  defaultCategories as categories,
  useProducts,
} from "../home/modules/useProducts";
import { EmptySearch } from "@/components/ui/EmptyState";
import { showToast } from "@/components/ui/Toast";
import { useAccount } from "../account/modules/useAccount";
import { useFavorites } from "../favorites/modules/useFavorites";
import { useRecommendations } from "../home/modules/useRecommendations";

type TSearchForm = {
  search: string;
};

type TRow = TProduct[];

type TSection = {
  title: string;
  data: TRow[];
};

const normalizeVi = (str: string) =>
  str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

// ✅ (CHỈ THÊM) key lịch sử tìm kiếm
const RECENT_SEARCH_KEY_BASE = "recent_search_terms_v1";
const RECENT_SEARCH_KEY = `${RECENT_SEARCH_KEY_BASE}_guest`;

export function SearchScreen() {
  const { data: account } = useAccount();
  const { data: recommendations } = useRecommendations(account?._id);
  const { isFavorite, toggleFavorite } = useFavorites(account?._id);
  const params = useLocalSearchParams<{ q?: string }>();
  const initialKeyword = (params.q as string) ?? "";

  const form = useForm<TSearchForm>({
    defaultValues: { search: initialKeyword },
  });

  const search = form.watch("search");

  const {
    data: sections = [],
    isFetching,
    refetch,
  } = useProducts("") as {
    data: TSection[];
    isFetching: boolean;
    refetch: () => Promise<any>;
  };

  /* ---------------- (CHỈ THÊM) RECENT SEARCH + XOÁ ---------------- */
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const json = await AsyncStorage.getItem(RECENT_SEARCH_KEY);
        if (json) {
          const arr = JSON.parse(json);
          if (Array.isArray(arr)) setRecentSearches(arr);
          else setRecentSearches([]);
        } else {
          setRecentSearches([]);
        }
      } catch (e) {
        console.log("load recent search error", e);
      }
    })();
  }, []);

  const handleRemoveRecent = useCallback(async (term: string) => {
    try {
      const json = await AsyncStorage.getItem(RECENT_SEARCH_KEY);
      const arr = json ? JSON.parse(json) : [];
      const next = Array.isArray(arr) ? arr.filter((t) => t !== term) : [];
      setRecentSearches(next);
      await AsyncStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch (e) {
      console.log("remove recent search error", e);
    }
  }, []);

  /* ---------------- DÙNG showToast() GLOBAL, BỎ STATE CŨ ---------------- */

  const handleAddSuccess = useCallback(() => {
    showToast("Đã thêm vào giỏ hàng", "success");
  }, []);

  /* ---------------- FILTER PRODUCTS ---------------- */
  const allProducts = useMemo(
    () =>
      (sections ?? []).flatMap((section) => {
        if (!section?.data) return [];
        const catKey = section.title;
        const catTitle =
          categories.find((c) => c.key === catKey)?.title ?? catKey;

        return section.data.flatMap((row) =>
          (row ?? []).map((product) => ({
            product,
            catKey,
            catTitle,
          })),
        );
      }),
    [sections],
  );

  const filteredProducts = useMemo(() => {
    const keyword = search.trim();
    const normKeyword = normalizeVi(keyword);

    if (!normKeyword) return [];

    const result: TProduct[] = [];
    const seen = new Set<string>();

    for (const item of allProducts) {
      const nameNorm = normalizeVi(item.product.name);
      const catTitleNorm = normalizeVi(item.catTitle);
      const catKeyNorm = normalizeVi(item.catKey);

      const matchName = nameNorm.includes(normKeyword);
      const matchCategory =
        catTitleNorm.includes(normKeyword) || catKeyNorm.includes(normKeyword);

      if (matchName || matchCategory) {
        if (!seen.has(item.product._id)) {
          seen.add(item.product._id);
          result.push(item.product);
        }
      }
    }

    const productRank = new Map(
      (recommendations?.products ?? []).map((product, index) => [
        product._id,
        index,
      ]),
    );
    return result.sort(
      (left, right) =>
        (productRank.get(left._id) ?? Number.MAX_SAFE_INTEGER) -
        (productRank.get(right._id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [allProducts, search, recommendations]);

  const rows = useMemo<TRow[]>(() => {
    const chunks: TRow[] = [];
    for (let i = 0; i < filteredProducts.length; i += 3) {
      chunks.push(filteredProducts.slice(i, i + 3));
    }
    return chunks;
  }, [filteredProducts]);

  const renderItem = ({ item }: { item: TRow }) => (
    <View style={styles.row}>
      {item.map((product) => (
        <HomeProductItem
          key={product._id}
          product={product}
          onAddToCartSuccess={handleAddSuccess}
          showFavoriteToggle={!!account}
          isFavorite={isFavorite(product._id)}
          onFavoriteToggle={() => toggleFavorite(product)}
        />
      ))}
    </View>
  );

  const hasKeyword = search.trim().length > 0;

  return (
    <FormProvider {...form}>
      <View style={styles.container}>
        {/* HEADER đỏ + ô search */}
        <View style={styles.headerWrapper}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <Icon
                type="ion"
                name="chevron-back"
                size={Sizes.wpx(22)}
                color={Colors.Background}
              />
            </TouchableOpacity>

            <View style={styles.headerSearchWrapper}>
              <Input
                name="search"
                placeholder="Bạn muốn tìm gì?"
                renderIconLeft={() => (
                  <Icon type="evil" name="search" color={Colors.Primary} />
                )}
                textInputProps={{
                  autoFocus: true,
                  returnKeyType: "search",
                  onSubmitEditing: () => refetch(),
                }}
              />
            </View>
          </View>
        </View>

        {hasKeyword && (
          <Text style={styles.resultTitle}>
            Kết quả cho: <Text style={{ fontWeight: "700" }}>{search}</Text>
          </Text>
        )}

        {/* ✅ (CHỈ THÊM) TÌM KIẾM GẦN ĐÂY + NÚT XOÁ */}
        {!hasKeyword && recentSearches.length > 0 && (
          <View style={styles.recentBox}>
            <Text style={styles.recentTitle}>Tìm kiếm gần đây</Text>

            {recentSearches.map((term) => (
              <View key={term} style={styles.recentRow}>
                <TouchableOpacity
                  style={styles.recentLeft}
                  onPress={() => form.setValue("search", term)}
                >
                  <Icon
                    type="ion"
                    name="time-outline"
                    size={Sizes.wpx(18)}
                    color="#757575"
                  />
                  <Text style={styles.recentText} numberOfLines={1}>
                    {term}
                  </Text>
                </TouchableOpacity>

                {/* nút ❌ */}
                <TouchableOpacity
                  style={styles.recentDeleteBtn}
                  onPress={() => handleRemoveRecent(term)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Icon
                    type="ion"
                    name="close"
                    size={Sizes.wpx(16)}
                    color="#9e9e9e"
                  />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <FlatList
          data={rows}
          keyExtractor={(item, index) => (item?.[0]?._id ?? "row") + index}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={{ height: Sizes.xs }} />}
          contentContainerStyle={{
            paddingBottom: Sizes.lg,
          }}
          refreshing={isFetching}
          onRefresh={refetch}
          ListEmptyComponent={() =>
            hasKeyword ? (
              <EmptySearch
                query={search}
                onClear={() => form.setValue("search", "")}
              />
            ) : null
          }
        />
      </View>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  headerWrapper: {
    backgroundColor: Colors.Surface,
    paddingTop: Sizes.xl * 2,
    paddingBottom: Sizes.sm,
    paddingHorizontal: Sizes.sm,
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
    ...Shadows.soft,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.sm,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  headerSearchWrapper: {
    flex: 1,
    backgroundColor: Colors.SurfaceMuted,
    borderRadius: Radius.md,
    paddingRight: Sizes.xs,
  },
  resultTitle: {
    paddingHorizontal: Sizes.sm,
    paddingVertical: Sizes["2xs"],
    fontSize: Sizes.sm,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    columnGap: Sizes.xs,
    paddingHorizontal: Sizes.sm,
    marginBottom: Sizes.xs,
  },
  emptyBox: {
    paddingVertical: Sizes.xl,
    paddingHorizontal: Sizes.sm,
    alignItems: "center",
    gap: Sizes.sm,
  },

  /* ✅ (CHỈ THÊM) RECENT SEARCH UI */
  recentBox: {
    paddingHorizontal: Sizes.sm,
    paddingTop: Sizes.sm,
    paddingBottom: Sizes.xs,
  },
  recentTitle: {
    fontSize: Sizes.sm,
    fontFamily: Typography.heading,
    color: Colors.Text,
    marginBottom: Sizes["2xs"],
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Sizes["2xs"],
  },
  recentLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.xs,
    flex: 1,
    paddingRight: Sizes.sm,
  },
  recentText: {
    fontSize: Sizes.sm,
    color: Colors.Text,
    fontFamily: Typography.body,
    flex: 1,
  },
  recentDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },

  /* TOAST */
  toastContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: Sizes.xl,
    alignItems: "center",
    zIndex: 20,
  },
  toastBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Sizes.lg,
    paddingVertical: Sizes.sm,
    borderRadius: Radius.lg,
    backgroundColor: Colors.Success,
    gap: Sizes.xs,
    elevation: 6,
  },
  toastText: {
    color: "#fff",
    fontFamily: Typography.bold,
    fontSize: Sizes.md,
  },
});
