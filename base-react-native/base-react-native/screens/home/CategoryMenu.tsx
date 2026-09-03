import { Pressable } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { EmptyCategory } from "@/components/ui/EmptyState";
import { CATEGORIES } from "@/constants/category";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import socketService from "@/utils/socket";
import { HomeCart } from "./items/HomeCart";
import { HomeFooter } from "./items/HomeFooter";
import { HomeProductItem } from "./items/HomeProductItem";
import { useTranslation } from "react-i18next";
import { useAccount } from "../account/modules/useAccount";
import { useFavorites } from "../favorites/modules/useFavorites";
import { useRecommendations } from "./modules/useRecommendations";

type TCategory = (typeof CATEGORIES)[number];

function useCategoryProducts() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["APP", "PRODUCTS", { search: "" }],
    queryFn: () => REQUEST_API.getProducts(""),
    staleTime: 0,
    gcTime: 1000 * 60 * 5,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  useFocusEffect(
    React.useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });
    }, [queryClient]),
  );

  React.useEffect(() => {
    const socket = socketService.connect();
    const handleProductsUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });
    };

    socket.on("productsUpdated", handleProductsUpdated);
    return () => {
      socket.off("productsUpdated", handleProductsUpdated);
    };
  }, [queryClient]);

  return query;
}

export function CategoryMenu() {
  const { t } = useTranslation();
  const { data: account } = useAccount();
  const { data: recommendations } = useRecommendations(account?._id);
  const { isFavorite, toggleFavorite } = useFavorites(account?._id);
  const navigation = useNavigation<any>();
  const params = useLocalSearchParams<{ category?: string | string[] }>();
  const requestedCategory = Array.isArray(params.category)
    ? params.category[0]
    : params.category;
  const initialCategory: string =
    requestedCategory &&
    CATEGORIES.some((category) => category.value === requestedCategory)
      ? requestedCategory
      : CATEGORIES[0].value;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: t("Danh mục sản phẩm"),
      headerStyle: { backgroundColor: Colors.Surface },
      headerTintColor: Colors.Primary,
      headerShadowVisible: false,
      headerTitleStyle: {
        fontSize: Sizes.wpx(18),
        fontFamily: Typography.heading,
        color: Colors.Text,
      },
    });
  }, [navigation, t]);

  const { data: products = [], isFetching, refetch } = useCategoryProducts();
  const [selectedKey, setSelectedKey] = useState(initialCategory);
  const categoryListRef = useRef<FlatList<TCategory>>(null);
  const appliedPersonalizedDefault = useRef(false);

  const categoryData = useMemo(() => {
    const rank = new Map(
      (recommendations?.categoryOrder ?? []).map((category, index) => [
        category,
        index,
      ]),
    );
    return [...CATEGORIES].sort(
      (left, right) =>
        (rank.get(left.value) ?? Number.MAX_SAFE_INTEGER) -
        (rank.get(right.value) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [recommendations]);
  const categoryDataRef = useRef<TCategory[]>(categoryData);
  categoryDataRef.current = categoryData;

  const selectedCategory =
    categoryData.find((category) => category.value === selectedKey) ??
    categoryData[0];

  const productRank = useMemo(
    () =>
      new Map(
        (recommendations?.products ?? []).map((product, index) => [
          product._id,
          index,
        ]),
      ),
    [recommendations],
  );

  const selectedProducts = useMemo(
    () =>
      products
        .filter((product) => product.category === selectedKey)
        .sort(
          (left, right) =>
            (productRank.get(left._id) ?? Number.MAX_SAFE_INTEGER) -
            (productRank.get(right._id) ?? Number.MAX_SAFE_INTEGER),
        ),
    [products, selectedKey, productRank],
  );

  const scrollCategoryIntoView = React.useCallback((key: string) => {
    const index = categoryDataRef.current.findIndex(
      (category) => category.value === key,
    );
    if (index < 0) return;

    categoryListRef.current?.scrollToIndex({
      index,
      animated: true,
      viewPosition: 0.45,
    });
  }, []);

  const handleSelectCategory = React.useCallback(
    (key: string) => {
      setSelectedKey(key);
      scrollCategoryIntoView(key);
    },
    [scrollCategoryIntoView],
  );

  React.useEffect(() => {
    setSelectedKey(initialCategory);
    const timeout = setTimeout(() => {
      scrollCategoryIntoView(initialCategory);
    }, 120);

    return () => clearTimeout(timeout);
  }, [initialCategory, scrollCategoryIntoView]);

  React.useEffect(() => {
    const topCategory = recommendations?.categoryOrder?.[0];
    if (
      requestedCategory ||
      appliedPersonalizedDefault.current ||
      !topCategory
    ) {
      return;
    }
    appliedPersonalizedDefault.current = true;
    setSelectedKey(topCategory);
    scrollCategoryIntoView(topCategory);
  }, [recommendations, requestedCategory, scrollCategoryIntoView]);

  return (
    <SafeAreaView style={styles.container} edges={["left", "right"]}>
      <View style={[styles.categoryBar, Shadows.soft]}>
        <FlatList<TCategory>
          ref={categoryListRef}
          horizontal
          data={categoryData}
          keyExtractor={(category) => category.value}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={categoryData.length}
          contentContainerStyle={styles.categoryContent}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            categoryListRef.current?.scrollToOffset({
              offset: Math.max(0, index * averageItemLength),
              animated: true,
            });
          }}
          renderItem={({ item: category }) => {
            const isSelected = category.value === selectedKey;

            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Danh mục ${category.label}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => handleSelectCategory(category.value)}
                style={({ pressed }) => [
                  styles.categoryChip,
                  isSelected && styles.categoryChipSelected,
                  pressed && styles.categoryChipPressed,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.categoryChipText,
                    isSelected && styles.categoryChipTextSelected,
                  ]}
                >
                  {category.label}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      <FlatList<TProduct>
        key={selectedKey}
        data={selectedProducts}
        numColumns={2}
        keyExtractor={(product) => product._id}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={styles.productRow}
        contentContainerStyle={styles.productContent}
        refreshing={isFetching}
        onRefresh={() => void refetch()}
        ListHeaderComponent={
          <View style={styles.sectionHeader}>
            <View
              style={styles.sectionIcon}
              importantForAccessibility="no-hide-descendants"
            >
              <Icon
                type="material"
                name="grid-view"
                size={Sizes.lg}
                color={Colors.Primary}
              />
            </View>
            <View style={styles.sectionCopy}>
              <Text style={styles.eyebrow}>ĐANG XEM</Text>
              <Text style={styles.sectionTitle}>{selectedCategory.label}</Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{selectedProducts.length}</Text>
              <Text style={styles.countLabel}>sản phẩm</Text>
            </View>
          </View>
        }
        renderItem={({ item: product }) => (
          <HomeProductItem
            product={product}
            showFavoriteToggle={!!account}
            isFavorite={isFavorite(product._id)}
            onFavoriteToggle={() => toggleFavorite(product)}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.rowSeparator} />}
        ListEmptyComponent={
          isFetching ? (
            <View style={styles.loader}>
              <ActivityIndicator color={Colors.Primary} size="large" />
              <Text style={styles.loaderText}>Đang tải sản phẩm...</Text>
            </View>
          ) : (
            <EmptyCategory categoryName={selectedCategory.label} />
          )
        }
      />

      <HomeFooter bottomOffset={0} />
      <HomeCart />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  categoryBar: {
    zIndex: 2,
    backgroundColor: Colors.Surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.Border,
  },
  categoryContent: {
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes.sm,
    gap: Sizes.xs,
  },
  categoryChip: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: Sizes.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    borderRadius: Radius.pill,
    backgroundColor: Colors.Surface,
  },
  categoryChipSelected: {
    borderColor: Colors.Primary,
    backgroundColor: Colors.Primary,
  },
  categoryChipPressed: {
    opacity: 0.72,
  },
  categoryChipText: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.semibold,
  },
  categoryChipTextSelected: {
    color: Colors.OnPrimary,
  },
  productContent: {
    flexGrow: 1,
    paddingHorizontal: Sizes.md,
    paddingBottom: Sizes.wpx(132),
  },
  productRow: {
    gap: Sizes.sm,
  },
  rowSeparator: {
    height: Sizes.sm,
  },
  sectionHeader: {
    minHeight: Sizes.wpx(82),
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Sizes.md,
  },
  sectionIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.PrimarySoft,
    marginRight: Sizes.sm,
  },
  sectionCopy: {
    flex: 1,
  },
  eyebrow: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(10),
    letterSpacing: 0.7,
    fontFamily: Typography.bold,
  },
  sectionTitle: {
    marginTop: Sizes.wpx(2),
    color: Colors.Text,
    fontSize: Sizes.wpx(19),
    lineHeight: Sizes.wpx(24),
    fontFamily: Typography.heading,
  },
  countBadge: {
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: Sizes.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.SurfaceMuted,
  },
  countText: {
    color: Colors.Primary,
    fontSize: Sizes.wpx(15),
    fontFamily: Typography.bold,
  },
  countLabel: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(10),
    fontFamily: Typography.medium,
  },
  loader: {
    minHeight: Sizes.wpx(260),
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes.sm,
  },
  loaderText: {
    color: Colors.Primary,
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.medium,
  },
});
