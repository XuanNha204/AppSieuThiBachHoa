import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import {
  Colors,
  Radius,
  SCREEN_WIDTH,
  Shadows,
  Sizes,
  Typography,
} from "@/utils";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Voice from "@react-native-voice/voice";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FormProvider, useForm } from "react-hook-form";
import {
  Animated,
  ActivityIndicator,
  NativeModules,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Carousel from "react-native-reanimated-carousel";
import { cartBottomSheetModalRef, HomeCart } from "./items/HomeCart";
import { HomeFooter } from "./items/HomeFooter";
import { HomeProductItem } from "./items/HomeProductItem";
import { useProducts } from "./modules/useProducts";
import { useAccount } from "../account/modules/useAccount";
import { useFavorites } from "../favorites/modules/useFavorites";
import { useRecommendations } from "./modules/useRecommendations";
import socketService from "@/utils/socket";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type TSearchForm = {
  search: string;
};

type TRow = TProduct[];

type TSection = {
  key: string;
  title: string;
  data: TRow[];
};

// Recent search
const RECENT_SEARCH_KEY_BASE = "recent_search_terms_v1";

const normalizeVi = (str: string) =>
  str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

const hasVoiceModule = !!(NativeModules as any).RCTVoice;

// Banner images
const BANNER_IMAGES = [
  require("../../assets/photos/banner1.jpg"),
  require("../../assets/photos/banner2.jpg"),
  require("../../assets/photos/banner3.jpg"),
  require("../../assets/photos/banner4.png"),
];

// ─── Category Title Section ──────────────────────────────────────────────────

const CategorySectionTitle = ({
  title,
  onViewAll,
}: {
  title: string;
  onViewAll: () => void;
}) => {
  const displayTitle = title.trim();

  return (
    <View style={categoryStyles.wrapper}>
      <View style={categoryStyles.iconWrap}>
        <Icon
          type="material"
          name="eco"
          size={Sizes.lg}
          color={Colors.Primary}
        />
      </View>
      <View style={categoryStyles.copy}>
        <Text style={categoryStyles.eyebrow}>DANH MỤC</Text>
        <Text style={categoryStyles.text}>{displayTitle}</Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Xem tất cả sản phẩm ${displayTitle}`}
        activeOpacity={0.72}
        onPress={onViewAll}
        style={categoryStyles.action}
      >
        <Text style={categoryStyles.actionText}>Xem tất cả</Text>
        <Icon
          type="material"
          name="chevron-right"
          size={Sizes.lg}
          color={Colors.Primary}
        />
      </TouchableOpacity>
    </View>
  );
};

const categoryStyles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Sizes.md,
    paddingTop: Sizes.lg,
    paddingBottom: Sizes.sm,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.PrimarySoft,
    marginRight: Sizes.sm,
  },
  copy: {
    flex: 1,
  },
  eyebrow: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(10),
    letterSpacing: 0.7,
    fontFamily: Typography.bold,
  },
  text: {
    marginTop: Sizes.wpx(2),
    fontSize: Sizes.wpx(17),
    lineHeight: Sizes.wpx(22),
    fontFamily: Typography.heading,
    color: Colors.Text,
  },
  action: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: Sizes.sm,
  },
  actionText: {
    color: Colors.Primary,
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.semibold,
  },
});

// ─── Header ─────────────────────────────────────────────────────────────────

const BANNER_ASPECT_RATIO = 1800 / 560;
const SEARCH_BAR_HEIGHT = Sizes.wpx(52);

const formatDisplayName = (value?: string) => {
  const name = (value ?? "Khách").trim();
  if (!name) return "Khách";

  return name
    .split(/\s+/)
    .map((word) =>
      word.length > 0
        ? `${word.charAt(0).toLocaleUpperCase("vi-VN")}${word.slice(1)}`
        : word,
    )
    .join(" ");
};

const HomeHeader = ({
  account,
  cartCount,
  search,
  recording,
  onMenuPress,
  onCartPress,
  onMicPress,
  onSearchChange,
  onSearchFocus,
  onSearchSubmit,
}: {
  account: any;
  cartCount: number;
  search: string;
  recording: boolean;
  onMenuPress: () => void;
  onCartPress: () => void;
  onMicPress: () => void;
  onSearchChange: (text: string) => void;
  onSearchFocus: () => void;
  onSearchSubmit: (term?: string) => void;
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ paddingTop: insets.top }}>
      {/* Gradient header */}
      <LinearGradient
        colors={["#10291F", "#174A35", "#356A4D"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[headerStyles.gradient, { paddingBottom: Sizes.sm }]}
      >
        {/* Top row: menu + greeting */}
        <View style={headerStyles.topRow}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Mở danh mục"
            onPress={onMenuPress}
            style={headerStyles.menuBtn}
          >
            <Icon type="material" name="menu" size={Sizes.xl} color="#fff" />
          </TouchableOpacity>

          <View style={headerStyles.greeting}>
            <Text style={headerStyles.greetingSmall}>Xin chào,</Text>
            <Text style={headerStyles.greetingName}>
              {formatDisplayName(account?.name)}
            </Text>
            <Text style={headerStyles.greetingSub}>
              Hôm nay bạn muốn mua gì?
            </Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Giỏ hàng, ${cartCount} sản phẩm`}
            onPress={onCartPress}
            style={headerStyles.cartBtn}
          >
            <Icon
              type="material"
              name="shopping-cart"
              size={Sizes.xl}
              color="#fff"
            />
            {cartCount > 0 && (
              <View style={headerStyles.cartBadge}>
                <Text style={headerStyles.cartBadgeText}>
                  {cartCount > 99 ? "99+" : cartCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Search bar (nổi trên gradient) */}
      <View style={headerStyles.searchBarWrapper}>
        <View style={headerStyles.searchBar}>
          <View style={headerStyles.searchIconWrap}>
            <Icon
              type="material"
              name="search"
              color={Colors.TextMuted}
              size={Sizes.lg}
            />
          </View>
          <TextInput
            value={search}
            placeholder="Tìm kiếm sản phẩm..."
            placeholderTextColor="#9E9E9E"
            style={headerStyles.searchInput}
            onChangeText={onSearchChange}
            onFocus={onSearchFocus}
            onSubmitEditing={() => onSearchSubmit(search)}
            returnKeyType="search"
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              recording
                ? "Dừng tìm kiếm bằng giọng nói"
                : "Tìm kiếm bằng giọng nói"
            }
            onPress={onMicPress}
            style={[
              headerStyles.micBtn,
              recording && headerStyles.micBtnActive,
            ]}
          >
            <Icon
              type="material"
              name="mic"
              color={recording ? "#fff" : Colors.TextMuted}
              size={Sizes.lg}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const headerStyles = StyleSheet.create({
  gradient: {
    paddingHorizontal: Sizes.md,
    paddingTop: Sizes.sm,
    borderBottomLeftRadius: Radius.xl,
    borderBottomRightRadius: Radius.xl,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.sm,
  },
  menuBtn: {
    width: Sizes.wpx(44),
    height: Sizes.wpx(44),
    borderRadius: Radius.md,
    backgroundColor: "rgba(255,255,255,0.13)",
    justifyContent: "center",
    alignItems: "center",
  },
  greeting: {
    flex: 1,
  },
  greetingSmall: {
    fontSize: Sizes.wpx(13),
    color: "rgba(255,255,255,0.85)",
    fontFamily: Typography.body,
  },
  greetingName: {
    fontSize: Sizes.wpx(19),
    color: "#fff",
    fontFamily: Typography.display,
    lineHeight: Sizes.wpx(26),
  },
  greetingSub: {
    fontSize: Sizes.wpx(12),
    color: "rgba(255,255,255,0.7)",
    fontFamily: Typography.medium,
    marginTop: 1,
  },
  cartBtn: {
    position: "relative",
    width: Sizes.wpx(44),
    height: Sizes.wpx(44),
    borderRadius: Radius.md,
    backgroundColor: "rgba(255,255,255,0.13)",
    justifyContent: "center",
    alignItems: "center",
  },
  cartBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.Accent,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    fontSize: 10,
    fontFamily: Typography.bold,
    color: Colors.Text,
  },
  searchBarWrapper: {
    paddingHorizontal: Sizes.md,
    marginTop: -Sizes.sm,
    marginBottom: Sizes.sm,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Sizes.sm,
    height: SEARCH_BAR_HEIGHT,
    ...Shadows.card,
    borderWidth: 1,
    borderColor: Colors.Border,
  },
  searchIconWrap: {
    marginRight: Sizes.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: Sizes.wpx(14),
    color: Colors.Text,
    fontFamily: Typography.body,
    paddingVertical: 0,
  },
  micBtn: {
    width: Sizes.wpx(44),
    height: Sizes.wpx(44),
    borderRadius: Sizes.wpx(22),
    backgroundColor: Colors.SurfaceMuted,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: Sizes.xs,
  },
  micBtnActive: {
    backgroundColor: Colors.Primary,
  },
});

// ─── Banner ─────────────────────────────────────────────────────────────────

const BannerCarousel = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const { width: windowWidth } = useWindowDimensions();
  const bannerWidth = windowWidth - Sizes.md * 2;
  const bannerHeight = bannerWidth / BANNER_ASPECT_RATIO;

  return (
    <View style={bannerStyles.wrapper}>
      <View
        style={[
          bannerStyles.shadowWrapper,
          { width: bannerWidth, height: bannerHeight },
        ]}
      >
        <View style={bannerStyles.clip}>
          <Carousel
            width={bannerWidth}
            height={bannerHeight}
            data={BANNER_IMAGES}
            autoPlay={autoPlay}
            autoPlayInterval={3500}
            scrollAnimationDuration={800}
            onSnapToItem={(index) => setActiveIndex(index)}
            renderItem={({ item, index }) => (
              <Image
                accessible
                accessibilityLabel={`Ưu đãi ${index + 1}`}
                source={item}
                style={bannerStyles.image}
                contentFit="cover"
                transition={300}
              />
            )}
          />
        </View>

        <View style={bannerStyles.dots} pointerEvents="none">
          {BANNER_IMAGES.map((_, i) => (
            <View
              key={i}
              style={[
                bannerStyles.dot,
                i === activeIndex && bannerStyles.dotActive,
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={autoPlay ? "Tạm dừng banner" : "Tiếp tục banner"}
          activeOpacity={0.76}
          onPress={() => setAutoPlay((value) => !value)}
          style={bannerStyles.pauseButton}
        >
          <Icon
            type="material"
            name={autoPlay ? "pause" : "play-arrow"}
            size={Sizes.lg}
            color="#fff"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const bannerStyles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes.sm,
  },
  shadowWrapper: {
    position: "relative",
    borderRadius: Radius.md,
    backgroundColor: Colors.Surface,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  clip: {
    flex: 1,
    overflow: "hidden",
    borderRadius: Radius.md,
  },
  image: {
    width: "100%",
    height: "100%",
    backgroundColor: Colors.SurfaceMuted,
  },
  dots: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: Sizes.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.62)",
  },
  dotActive: {
    width: 20,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#fff",
  },
  pauseButton: {
    position: "absolute",
    top: Sizes.xs,
    right: Sizes.xs,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16,41,31,0.58)",
  },
});

type TQuickCategory = {
  key: string;
  title: string;
};

const QuickCategoryFilter = ({
  categories,
  selectedKey,
  onSelect,
}: {
  categories: TQuickCategory[];
  selectedKey: string;
  onSelect: (key: string) => void;
}) => {
  const options = [{ key: "all", title: "Tất cả" }, ...categories];

  return (
    <View style={quickCategoryStyles.wrapper}>
      <Text style={quickCategoryStyles.title}>Mua sắm theo danh mục</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={quickCategoryStyles.content}
      >
        {options.map((category) => {
          const isSelected = category.key === selectedKey;

          return (
            <TouchableOpacity
              key={category.key}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              activeOpacity={0.76}
              onPress={() => onSelect(category.key)}
              style={[
                quickCategoryStyles.chip,
                isSelected && quickCategoryStyles.chipSelected,
              ]}
            >
              <Text
                style={[
                  quickCategoryStyles.chipText,
                  isSelected && quickCategoryStyles.chipTextSelected,
                ]}
              >
                {category.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const quickCategoryStyles = StyleSheet.create({
  wrapper: {
    paddingTop: Sizes.sm,
  },
  title: {
    paddingHorizontal: Sizes.md,
    marginBottom: Sizes.xs,
    color: Colors.Text,
    fontSize: Sizes.wpx(15),
    lineHeight: Sizes.wpx(20),
    fontFamily: Typography.semibold,
  },
  content: {
    paddingHorizontal: Sizes.md,
    gap: Sizes.xs,
  },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: Sizes.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    borderRadius: Radius.pill,
    backgroundColor: Colors.Surface,
  },
  chipSelected: {
    borderColor: Colors.Primary,
    backgroundColor: Colors.Primary,
  },
  chipText: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.semibold,
  },
  chipTextSelected: {
    color: Colors.OnPrimary,
  },
});

// ─── Main Home Component ─────────────────────────────────────────────────────

export function Home() {
  const queryClient = useQueryClient();
  const form = useForm<TSearchForm>({
    defaultValues: { search: "" },
  });
  const search = form.watch("search");

  const { data: account } = useAccount();
  const { data: recommendations } = useRecommendations(account?._id);
  const { isFavorite, toggleFavorite } = useFavorites(account?._id);

  const storageSuffix = account?.email || (account as any)?._id || "guest";
  const RECENT_SEARCH_KEY = `${RECENT_SEARCH_KEY_BASE}_${storageSuffix}`;

  const {
    data: products = [],
    categories = [],
    isFetching,
    refetch,
  } = useProducts("") as {
    data: TSection[];
    categories: { key: string; title: string }[];
    isFetching: boolean;
    refetch: () => Promise<any>;
  };

  const [recording, setRecording] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showSuggestionBox, setShowSuggestionBox] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Toast
  const [showToast, setShowToast] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const triggerToast = useCallback(() => {
    setShowToast(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
    setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        setShowToast(false);
      });
    }, 1000);
  }, [fadeAnim]);

  // Recent search load
  useEffect(() => {
    (async () => {
      try {
        const json = await AsyncStorage.getItem(RECENT_SEARCH_KEY);
        if (json) {
          const arr = JSON.parse(json);
          setRecentSearches(Array.isArray(arr) ? arr : []);
        } else {
          setRecentSearches([]);
        }
      } catch (e) {
        console.log("load recent search error", e);
      }
    })();
  }, [RECENT_SEARCH_KEY]);

  const handleAddRecentSearch = useCallback(
    (term: string) => {
      const trimmed = term.trim();
      if (!trimmed) return;
      const normalizedNew = normalizeVi(trimmed);
      setRecentSearches((prev) => {
        const existing = prev.filter((t) => normalizeVi(t) !== normalizedNew);
        const next = [trimmed, ...existing].slice(0, 10);
        AsyncStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next)).catch(
          (e) => console.log("save recent search error", e),
        );
        return next;
      });
    },
    [RECENT_SEARCH_KEY],
  );

  const handleRemoveRecentSearch = useCallback(
    (term: string) => {
      const normalizedRemove = normalizeVi(term);
      setRecentSearches((prev) => {
        const next = prev.filter((t) => normalizeVi(t) !== normalizedRemove);
        AsyncStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next)).catch(
          (e) => console.log("remove recent search error", e),
        );
        return next;
      });
    },
    [RECENT_SEARCH_KEY],
  );

  const handleSubmitSearch = useCallback(
    (term?: string) => {
      const q = (term ?? search ?? "").trim();
      if (!q) return;
      handleAddRecentSearch(q);
      setShowSuggestionBox(false);
      router.push({ pathname: "/search", params: { q } } as any);
    },
    [search, handleAddRecentSearch],
  );

  const flatProducts = useMemo(
    () =>
      (products ?? []).flatMap((section) => section.data.flatMap((row) => row)),
    [products],
  );

  const rankedSections = useMemo(() => {
    const productRank = new Map(
      (recommendations?.products ?? []).map((product, index) => [
        product._id,
        index,
      ]),
    );
    const categoryRank = new Map(
      (recommendations?.categoryOrder ?? []).map((category, index) => [
        category,
        index,
      ]),
    );

    return products
      .map((section) => {
        const sortedProducts = section.data
          .flatMap((row) => row)
          .sort(
            (left, right) =>
              (productRank.get(left._id) ?? Number.MAX_SAFE_INTEGER) -
              (productRank.get(right._id) ?? Number.MAX_SAFE_INTEGER),
          );
        const rows: TRow[] = [];
        for (let index = 0; index < sortedProducts.length; index += 2) {
          rows.push(sortedProducts.slice(index, index + 2));
        }
        return { ...section, data: rows };
      })
      .sort(
        (left, right) =>
          (categoryRank.get(left.key) ?? Number.MAX_SAFE_INTEGER) -
          (categoryRank.get(right.key) ?? Number.MAX_SAFE_INTEGER),
      );
  }, [products, recommendations]);

  const nonEmptySections = useMemo(
    () => rankedSections.filter((section) => section.data.length > 0),
    [rankedSections],
  );

  const availableCategories = useMemo(
    () =>
      nonEmptySections.map((section) => ({
        key: section.key,
        title: section.title,
      })),
    [nonEmptySections],
  );

  const displayedSections = useMemo(() => {
    if (selectedCategory === "all") {
      return nonEmptySections.map((section) => ({
        ...section,
        data: section.data.slice(0, 2),
      }));
    }

    return nonEmptySections.filter(
      (section) => section.key === selectedCategory,
    );
  }, [nonEmptySections, selectedCategory]);

  const productSuggestions = useMemo(() => {
    const keyword = search.trim();
    const normKeyword = normalizeVi(keyword);
    if (!normKeyword) return [];
    const result: TProduct[] = [];
    for (const p of flatProducts) {
      if (normalizeVi(p.name).includes(normKeyword)) {
        result.push(p);
      }
      if (result.length >= 5) break;
    }
    return result;
  }, [flatProducts, search]);

  const categorySuggestions = useMemo(() => {
    const keyword = search.trim();
    const normKeyword = normalizeVi(keyword);
    if (!normKeyword) return [];
    return (categories ?? [])
      .filter((c) => {
        const t = normalizeVi(c.title ?? "");
        const k = normalizeVi(c.key ?? "");
        return t.includes(normKeyword) || k.includes(normKeyword);
      })
      .slice(0, 5);
  }, [search, categories]);

  const hasKeyword = search.trim().length > 0;

  useFocusEffect(
    useCallback(() => {
      form.reset({ search: "" });
      setShowSuggestionBox(false);
      queryClient.invalidateQueries({ queryKey: ["APP"] });
    }, [form, queryClient]),
  );

  useEffect(() => {
    const socket = socketService.connect();
    const handleProductsUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });
    };
    socket.on("productsUpdated", handleProductsUpdated);
    return () => {
      socket.off("productsUpdated", handleProductsUpdated);
    };
  }, [queryClient]);

  // Cart
  const { data: cart } = useQuery({
    queryKey: ["APP", "CARTS"],
    queryFn: REQUEST_API.getCarts,
  });

  const cartItems = (cart as any)?.items ?? [];
  const cartCount: number = cartItems.reduce(
    (sum: number, item: any) => sum + (item.quantity ?? 0),
    0,
  );

  const handlePresentCart = () => cartBottomSheetModalRef?.current?.present?.();

  // Voice
  useEffect(() => {
    if (!hasVoiceModule) return;

    Voice.onSpeechResults = (event: any) => {
      const text = event.value?.[0] ?? "";
      form.setValue("search", text);
      setShowSuggestionBox(true);
    };
    Voice.onSpeechError = () => setRecording(false);
    Voice.onSpeechEnd = () => setRecording(false);

    return () => {
      try {
        Voice.destroy()
          .then(() => Voice.removeAllListeners())
          .catch(() => {});
      } catch {}
    };
  }, [form]);

  const toggleRecording = () => {
    if (!hasVoiceModule) return;
    if (recording) {
      Voice.stop()
        .catch(() => {})
        .finally(() => setRecording(false));
    } else {
      setRecording(true);
      Voice.start("vi-VN").catch(() => setRecording(false));
    }
  };

  const renderEmptyComponent = useCallback(() => {
    return (
      <View style={listStyles.emptyContainer}>
        <Icon type="ion" name="basket-outline" color="#BDBDBD" size={48} />
        <Text style={listStyles.emptyText}>Không tìm thấy sản phẩm nào</Text>
        <Text style={listStyles.emptySubText}>
          Thử tìm kiếm với từ khóa khác
        </Text>
      </View>
    );
  }, []);

  return (
    <FormProvider {...form}>
      <View style={styles.container}>
        {/* ── CUSTOM HEADER + SEARCH ── */}
        <HomeHeader
          account={account}
          cartCount={cartCount}
          search={search}
          recording={recording}
          onMenuPress={() => router.push("/menu")}
          onCartPress={handlePresentCart}
          onMicPress={toggleRecording}
          onSearchChange={(text) => form.setValue("search", text)}
          onSearchFocus={() => setShowSuggestionBox(true)}
          onSearchSubmit={handleSubmitSearch}
        />

        {/* ── TOAST ── */}
        {showToast && (
          <Animated.View style={[styles.toastContainer, { opacity: fadeAnim }]}>
            <View style={styles.toastBox}>
              <Icon
                type="ion"
                name="checkmark-circle"
                size={Sizes.lg}
                color="#fff"
              />
              <Text style={styles.toastText}>Đã thêm vào giỏ hàng</Text>
            </View>
          </Animated.View>
        )}

        {/* ── SUGGESTION BOX ── */}
        {showSuggestionBox && (
          <View style={styles.suggestionBox}>
            {!hasKeyword ? (
              recentSearches.length > 0 ? (
                <View>
                  <Text style={styles.suggestionSectionTitle}>
                    Tìm kiếm gần đây
                  </Text>
                  {recentSearches.map((term) => (
                    <View key={term} style={styles.suggestionRow}>
                      <TouchableOpacity
                        style={{
                          flex: 1,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: Sizes.xs,
                        }}
                        onPress={() => handleSubmitSearch(term)}
                      >
                        <Icon
                          type="ion"
                          name="time-outline"
                          size={Sizes.wpx(18)}
                          color="#757575"
                        />
                        <Text style={styles.suggestionText} numberOfLines={1}>
                          {term}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleRemoveRecentSearch(term)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        style={styles.recentDeleteBtn}
                      >
                        <Text style={styles.recentDeleteText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                {productSuggestions.length > 0 && (
                  <View style={{ marginBottom: Sizes.sm }}>
                    <Text style={styles.suggestionSectionTitle}>
                      Sản phẩm gợi ý
                    </Text>
                    {productSuggestions.map((product) => (
                      <TouchableOpacity
                        key={product._id}
                        style={styles.suggestionRow}
                        onPress={() => handleSubmitSearch(product.name)}
                      >
                        <Icon
                          type="evil"
                          name="search"
                          size={Sizes.wpx(18)}
                          color="#757575"
                        />
                        <Text
                          style={[styles.suggestionText, { flex: 1 }]}
                          numberOfLines={1}
                        >
                          {product.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {categorySuggestions.length > 0 && (
                  <View>
                    <Text style={styles.suggestionSectionTitle}>
                      Danh mục gợi ý
                    </Text>
                    {categorySuggestions.map((cat) => (
                      <TouchableOpacity
                        key={cat.key}
                        style={styles.suggestionRow}
                        onPress={() => handleSubmitSearch(cat.title)}
                      >
                        <Icon
                          type="ion"
                          name="pricetag-outline"
                          size={Sizes.wpx(18)}
                          color="#757575"
                        />
                        <Text style={styles.suggestionText}>{cat.title}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {productSuggestions.length === 0 &&
                  categorySuggestions.length === 0 && (
                    <Text style={styles.suggestionEmptyText}>
                      Không có gợi ý phù hợp
                    </Text>
                  )}
              </ScrollView>
            )}
          </View>
        )}

        {/* ── PRODUCT LIST ── */}
        <SectionList<TRow, TSection>
          style={listStyles.list}
          sections={displayedSections}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={listStyles.contentContainer}
          refreshControl={
            <RefreshControl
              refreshing={isFetching}
              onRefresh={() => void refetch()}
              colors={[Colors.Primary]}
              tintColor={Colors.Primary}
            />
          }
          ListHeaderComponent={
            <View>
              <QuickCategoryFilter
                categories={availableCategories}
                selectedKey={selectedCategory}
                onSelect={setSelectedCategory}
              />
              <BannerCarousel />
            </View>
          }
          renderSectionHeader={({ section }) => (
            <CategorySectionTitle
              title={section.title}
              onViewAll={() =>
                router.push({
                  pathname: "/menu",
                  params: { category: section.key },
                } as any)
              }
            />
          )}
          renderItem={({ item: row }) => (
            <View style={listStyles.row}>
              {row.map((product) => (
                <HomeProductItem
                  key={product._id}
                  product={product}
                  onAddToCartSuccess={triggerToast}
                  showFavoriteToggle={!!account}
                  isFavorite={isFavorite(product._id)}
                  onFavoriteToggle={() => toggleFavorite(product)}
                />
              ))}
              {row.length === 1 && <View style={listStyles.emptySlot} />}
            </View>
          )}
          keyExtractor={(row, index) =>
            `${row.map((product) => product._id).join("-")}-${index}`
          }
          ListEmptyComponent={
            isFetching ? (
              <View style={listStyles.initialLoader}>
                <ActivityIndicator color={Colors.Primary} size="large" />
                <Text style={listStyles.loadingText}>Đang tải sản phẩm...</Text>
              </View>
            ) : (
              renderEmptyComponent()
            )
          }
          ListFooterComponent={<View style={listStyles.bottomSpacing} />}
        />

        <HomeFooter />
        <HomeCart />
      </View>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.Background,
    flex: 1,
  },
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
    borderRadius: Sizes.lg,
    backgroundColor: Colors.Success,
    gap: Sizes.xs,
    shadowColor: Colors.Text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: {
    color: "#fff",
    fontFamily: Typography.bold,
    fontSize: Sizes.md,
  },
  suggestionBox: {
    backgroundColor: Colors.Surface,
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.Border,
    maxHeight: Sizes.wpx(260),
  },
  suggestionSectionTitle: {
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.semibold,
    marginBottom: Sizes.xs,
    color: Colors.Text,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Sizes.xs,
    gap: Sizes.xs,
  },
  suggestionText: {
    fontSize: Sizes.wpx(13),
    color: Colors.Text,
    fontFamily: Typography.body,
  },
  suggestionEmptyText: {
    fontSize: Sizes.sm,
    color: Colors.TextMuted,
    textAlign: "center",
    paddingVertical: Sizes.sm,
  },
  recentDeleteBtn: {
    width: Sizes.wpx(24),
    height: Sizes.wpx(24),
    justifyContent: "center",
    alignItems: "center",
  },
  recentDeleteText: {
    color: Colors.Text,
    fontSize: Sizes.wpx(18),
    fontFamily: Typography.bold,
  },
});

const listStyles = StyleSheet.create({
  list: {
    flex: 1,
  },
  contentContainer: {
    flexGrow: 1,
  },
  row: {
    flexDirection: "row",
    paddingHorizontal: Sizes.md,
    marginBottom: Sizes.sm,
    gap: Sizes.sm,
  },
  emptySlot: {
    width: (SCREEN_WIDTH - Sizes.md * 2 - Sizes.sm) / 2,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: Sizes["3xl"],
    gap: Sizes.sm,
  },
  emptyText: {
    fontSize: Sizes.wpx(15),
    fontFamily: Typography.semibold,
    color: Colors.TextMuted,
  },
  emptySubText: {
    fontSize: Sizes.wpx(13),
    color: Colors.TextMuted,
  },
  initialLoader: {
    minHeight: Sizes.wpx(180),
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes.sm,
  },
  loadingText: {
    fontSize: Sizes.wpx(13),
    color: Colors.Primary,
    fontFamily: Typography.medium,
  },
  bottomSpacing: {
    height: Sizes.wpx(140),
  },
});
