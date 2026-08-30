import { Icon } from "@/elements";
import { Colors, Radius, SCREEN_WIDTH, Sizes, Typography } from "@/utils";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import { CATEGORIES, getCategoryLabel } from "@/constants/category";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ScrollView,
  SectionList,
  SectionListProps,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomeProductItem } from "./items/HomeProductItem";
import { EmptyCategory } from "@/components/ui/EmptyState";
import { HomeCart, cartBottomSheetModalRef } from "./items/HomeCart";
import { HomeFooter } from "./items/HomeFooter";
import socketService from "@/utils/socket";
import { useFocusEffect } from "expo-router";

type TRow = TProduct[];

type TSection = {
  title: string;
  key: string;
  data: TRow[];
};

/** Build sections: ALWAYS iterate CATEGORIES first, then filter products */
function buildSections(products: TProduct[]): TSection[] {
  return CATEGORIES.map((cat) => {
    const catProducts = products.filter((p) => (p as any).category === cat.value);
    const rows: TRow[] = [];
    for (let i = 0; i < catProducts.length; i += 2) {
      rows.push(catProducts.slice(i, i + 2) as TRow);
    }
    return {
      key: cat.value,
      title: cat.label,
      data: rows,
    };
  });
}

/** Shared useProducts hook — same queryKey as Home and useAddToCart */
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
    }, [queryClient])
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

  const items = query.data ?? [];
  const sections = useMemo(() => buildSections(items), [items]);

  return {
    ...query,
    data: sections,
  };
}

export function CategoryMenu() {
  const navigation = useNavigation<any>();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: "Danh mục sản phẩm",
      headerStyle: { backgroundColor: Colors.Surface },
      headerTintColor: Colors.Primary,
      headerShadowVisible: false,
      headerTitleStyle: {
        fontSize: Sizes.md,
        fontFamily: Typography.heading,
        color: Colors.Text,
      },
    });
  }, [navigation]);

  const { data: sections = [], isFetching, refetch } = useCategoryProducts();

  const [selectedKey, setSelectedKey] = useState<string>(CATEGORIES[0].value);

  const sectionListRef = useRef<SectionList<TRow, TSection>>(null);
  const sidebarScrollRef = useRef<ScrollView>(null);
  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;

  // Track if current scroll was triggered by code (to suppress sidebar feedback)
  const isProgrammaticScroll = useRef(false);

  // Stable section-key → sectionIndex map derived from CATEGORIES order
  const sectionIndexMap = useMemo(() => {
    const map: Record<string, number> = {};
    sections.forEach((sec, idx) => {
      map[sec.key] = idx;
    });
    return map;
  }, [sections]);

  // Stable category-index map for sidebar scroll estimation
  const categoryIndexMap = useMemo(() => {
    const map: Record<string, number> = {};
    CATEGORIES.forEach((cat, idx) => {
      map[cat.value] = idx;
    });
    return map;
  }, []);

  /**
   * Called when SectionList cannot resolve a section index (virtualized out of view).
   * Falls back to scrolling after a brief delay once the section renders.
   */
  const handleScrollToIndexFailed: SectionListProps<TRow, TSection>["onScrollToIndexFailed"] =
    React.useCallback(
      (info: { index: number; highestMeasuredFrameIndex: number; averageItemLength: number }) => {
        setTimeout(() => {
          const secs = sectionsRef.current;
          if (secs.length === 0) return;
          // Try scrolling to a nearby section that IS rendered
          const sectionIdx = Math.min(info.index, secs.length - 1);
          sectionListRef.current?.scrollToLocation({
            sectionIndex: sectionIdx,
            itemIndex: 0,
            animated: true,
            viewOffset: 0,
          });
        }, 100);
      },
      []
    );

  const handleSelectCategory = (key: string) => {
    setSelectedKey(key);

    // Keep sidebar active item visible
    const catIdx = categoryIndexMap[key];
    if (catIdx !== undefined && sidebarScrollRef.current) {
      sidebarScrollRef.current.scrollTo({
        y: catIdx * 60,
        animated: true,
      });
    }

    // Scroll SectionList to the right section using sectionIndex
    const sectionIdx = sectionIndexMap[key];
    if (sectionIdx !== undefined && sectionListRef.current) {
      isProgrammaticScroll.current = true;
      try {
        sectionListRef.current.scrollToLocation({
          sectionIndex: sectionIdx,
          itemIndex: 0,
          animated: true,
          viewOffset: 0,
        });
      } catch (_) {
        // Fallback — scrollToLocation may fail on unmounted refs
        isProgrammaticScroll.current = false;
      }
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["left", "right"]}>
      <View style={styles.body}>
        {/* Left: fixed category sidebar */}
        <View style={styles.leftColumn}>
          <ScrollView
            ref={sidebarScrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.leftScrollContent}
          >
            {CATEGORIES.map((cat) => {
              const isActive = cat.value === selectedKey;
              return (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Danh mục ${cat.label}`}
                  key={cat.value}
                  style={[styles.leftItem, isActive && styles.leftItemActive]}
                  onPress={() => handleSelectCategory(cat.value)}
                >
                  <Text
                    style={[
                      styles.leftItemText,
                      isActive && styles.leftItemTextActive,
                    ]}
                    numberOfLines={2}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Right: product sections */}
        <View style={styles.rightColumn}>
          <SectionList<TRow, TSection>
            ref={sectionListRef as any}
            sections={sections}
            keyExtractor={(item, index) => (item?.[0]?._id ?? "row") + index}
            onViewableItemsChanged={({ viewableItems }) => {
              // Skip sidebar update when scrolling was triggered by code
              if (isProgrammaticScroll.current) return;
              if (viewableItems.length > 0) {
                const first = viewableItems[0].section as TSection;
                if (first && first.key !== selectedKey) {
                  setSelectedKey(first.key);
                }
              }
            }}
            viewabilityConfig={{ itemVisiblePercentThreshold: 30 }}
            onScrollBeginDrag={() => {
              isProgrammaticScroll.current = false;
            }}
            onScrollToIndexFailed={handleScrollToIndexFailed}
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            windowSize={11}
            refreshing={isFetching}
            onRefresh={refetch}
            contentContainerStyle={{ paddingBottom: Sizes.xl }}
            ItemSeparatorComponent={() => <View style={{ height: Sizes.xs }} />}
            renderItem={({ item }) => (
              <View style={styles.productRow}>
                {item.map((product) => (
                  <HomeProductItem key={product._id} product={product} />
                ))}
              </View>
            )}
            renderSectionHeader={({ section }) => {
              const isActive = section.key === selectedKey;
              return (
                <View
                  style={[
                    styles.sectionHeader,
                    isActive && styles.sectionHeaderActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.sectionHeaderText,
                      isActive && styles.sectionHeaderTextActive,
                    ]}
                  >
                    {section.title}
                  </Text>
                  {section.data.length === 0 && (
                    <Text style={styles.emptyText}>Chưa có sản phẩm</Text>
                  )}
                </View>
              );
            }}
            ListEmptyComponent={!isFetching ? <EmptyCategory /> : null}
            showsVerticalScrollIndicator={false}
            stickySectionHeadersEnabled={false}
          />
        </View>
      </View>

      <HomeFooter bottomOffset={0} />
      <HomeCart />
    </SafeAreaView>
  );
}

const LEFT_WIDTH = Math.min(Math.floor(SCREEN_WIDTH * 0.28), 120);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  body: {
    flex: 1,
    flexDirection: "row",
  },
  leftColumn: {
    width: LEFT_WIDTH,
    backgroundColor: Colors.SurfaceMuted,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: Colors.Border,
  },
  leftScrollContent: {
    paddingVertical: Sizes.xs,
    paddingHorizontal: Sizes["2xs"],
    gap: 4,
  },
  leftItem: {
    minHeight: 58,
    paddingHorizontal: Sizes["2xs"],
    paddingVertical: Sizes.xs,
    justifyContent: "center",
    alignItems: "center",
  },
  leftItemActive: {
    backgroundColor: Colors.Surface,
    borderRadius: Radius.md,
    borderLeftWidth: 4,
    borderLeftColor: Colors.Accent,
  },
  leftItemText: {
    fontSize: Sizes.sm,
    lineHeight: Sizes.sm + 4,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    textAlign: "center",
  },
  leftItemTextActive: {
    color: Colors.Primary,
    fontFamily: Typography.semibold,
  },
  rightColumn: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  sectionHeader: {
    paddingHorizontal: Sizes.sm,
    paddingVertical: Sizes.xs,
    backgroundColor: Colors.Background,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionHeaderActive: {
    backgroundColor: Colors.PrimarySoft,
    borderRadius: Radius.md,
  },
  sectionHeaderText: {
    fontSize: Sizes.sm,
    fontFamily: Typography.heading,
    color: Colors.Text,
  },
  sectionHeaderTextActive: {
    color: Colors.Primary,
  },
  emptyText: {
    fontSize: Sizes.sm,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    fontStyle: "italic",
  },
  productRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Sizes.xs,
    paddingHorizontal: Sizes.sm,
    paddingBottom: Sizes.xs,
  },
  empty: {
    padding: Sizes.md,
    alignItems: "center",
  },
});
