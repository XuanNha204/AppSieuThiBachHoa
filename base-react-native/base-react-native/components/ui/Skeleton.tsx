import React, { useEffect, useRef } from "react";
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Colors, Sizes } from "@/utils";

interface SkeletonProps {
  width?: ViewStyle["width"];
  height?: ViewStyle["height"];
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = "100%",
  height = 16,
  borderRadius = 6,
  style,
}: SkeletonProps) {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    shimmer.start();
    return () => shimmer.stop();
  }, [shimmerAnim]);

  const opacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: Colors.SkeletonBase,
          opacity,
        },
        style,
      ]}
    />
  );
}

// ── Product Card Skeleton ────────────────────────────────────────────────────

export function ProductCardSkeleton({ index = 0 }: { index?: number }): React.JSX.Element {
  return (
    <View style={[styles.card, { marginLeft: index % 2 === 0 ? 0 : Sizes.sm }]}>
      <Skeleton width="100%" height={120} borderRadius={Sizes.xs} />
      <View style={styles.cardContent}>
        <Skeleton width="85%" height={14} style={{ marginBottom: 6 }} />
        <Skeleton width="60%" height={12} style={{ marginBottom: 8 }} />
        <View style={styles.cardRow}>
          <Skeleton width="45%" height={16} borderRadius={4} />
          <Skeleton width="30%" height={28} borderRadius={Sizes.xs} />
        </View>
      </View>
    </View>
  );
}

// ── Banner Skeleton ─────────────────────────────────────────────────────────

export function BannerSkeleton({ height = 180 }: { height?: number }): React.JSX.Element {
  return (
    <View style={styles.bannerContainer}>
      <Skeleton width="100%" height={height} borderRadius={Sizes.sm} />
      <View style={styles.bannerDots}>
        <Skeleton width={20} height={6} borderRadius={3} />
        <Skeleton width={6} height={6} borderRadius={3} style={{ marginHorizontal: 3 }} />
        <Skeleton width={6} height={6} borderRadius={3} />
      </View>
    </View>
  );
}

// ── Order Card Skeleton ────────────────────────────────────────────────────

export function OrderCardSkeleton(): React.JSX.Element {
  return (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <Skeleton width={120} height={14} />
        <Skeleton width={80} height={22} borderRadius={12} />
      </View>
      <Skeleton width="90%" height={12} style={{ marginTop: 8 }} />
      <View style={styles.orderFooter}>
        <Skeleton width={80} height={12} />
        <Skeleton width={100} height={30} borderRadius={Sizes.xs} />
      </View>
    </View>
  );
}

// ── Cart Item Skeleton ──────────────────────────────────────────────────────

export function CartItemSkeleton(): React.JSX.Element {
  return (
    <View style={styles.cartItem}>
      <Skeleton width={80} height={80} borderRadius={Sizes.xs} />
      <View style={styles.cartItemContent}>
        <Skeleton width="70%" height={14} style={{ marginBottom: 6 }} />
        <Skeleton width="50%" height={12} style={{ marginBottom: 10 }} />
        <View style={styles.cartItemRow}>
          <Skeleton width={100} height={16} />
          <Skeleton width={90} height={32} borderRadius={Sizes.xs} />
        </View>
      </View>
    </View>
  );
}

// ── Section Skeleton ───────────────────────────────────────────────────────

export function SectionSkeleton(): React.JSX.Element {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Skeleton width={120} height={18} />
        <Skeleton width={60} height={14} />
      </View>
      <View style={styles.sectionGrid}>
        <ProductCardSkeleton index={0} />
        <ProductCardSkeleton index={1} />
      </View>
    </View>
  );
}

// ── Home Skeleton (full screen) ────────────────────────────────────────────

export function HomeSkeleton(): React.JSX.Element {
  return (
    <View style={styles.homeSkeleton}>
      <BannerSkeleton height={160} />
      <View style={{ paddingHorizontal: Sizes.md }}>
        <Skeleton width="40%" height={20} style={{ marginTop: Sizes.md, marginBottom: Sizes.sm }} />
        <View style={styles.sectionGrid}>
          <ProductCardSkeleton index={0} />
          <ProductCardSkeleton index={1} />
        </View>
        <Skeleton width="40%" height={20} style={{ marginTop: Sizes.lg, marginBottom: Sizes.sm }} />
        <View style={styles.sectionGrid}>
          <ProductCardSkeleton index={0} />
          <ProductCardSkeleton index={1} />
        </View>
        <Skeleton width="40%" height={20} style={{ marginTop: Sizes.lg, marginBottom: Sizes.sm }} />
        <View style={styles.sectionGrid}>
          <ProductCardSkeleton index={0} />
          <ProductCardSkeleton index={1} />
        </View>
      </View>
    </View>
  );
}

// ── Order List Skeleton ─────────────────────────────────────────────────────

export function OrderListSkeleton({ count = 4 }: { count?: number }): React.JSX.Element {
  return (
    <View style={styles.orderList}>
      {Array.from({ length: count }).map((_, i) => (
        <OrderCardSkeleton key={i} />
      ))}
    </View>
  );
}

// ── Checkout Skeleton ───────────────────────────────────────────────────────

export function CheckoutSkeleton(): React.JSX.Element {
  return (
    <View style={styles.checkoutSkeleton}>
      <Skeleton width="100%" height={60} borderRadius={Sizes.xs} style={{ marginBottom: Sizes.sm }} />
      <CartItemSkeleton />
      <CartItemSkeleton />
      <View style={styles.checkoutDivider} />
      <Skeleton width="60%" height={14} style={{ marginBottom: 8 }} />
      <Skeleton width="40%" height={18} />
    </View>
  );
}

// ── Chat Message Skeleton ───────────────────────────────────────────────────

export function ChatMessageSkeleton(): React.JSX.Element {
  return (
    <View style={styles.chatMessage}>
      <Skeleton width={36} height={36} borderRadius={18} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Skeleton width="70%" height={14} style={{ marginBottom: 6 }} />
        <Skeleton width="50%" height={14} />
      </View>
    </View>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Generic
  homeSkeleton: { flex: 1, backgroundColor: Colors.Background },
  bannerContainer: { paddingHorizontal: Sizes.md, paddingTop: Sizes.sm },
  bannerDots: { flexDirection: "row", justifyContent: "center", marginTop: 8 },
  section: { marginTop: Sizes.lg },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: Sizes.sm },
  sectionGrid: { flexDirection: "row", flexWrap: "wrap", gap: Sizes.sm },

  // Product Card
  card: {
    width: "48%",
    backgroundColor: Colors.Surface,
    borderRadius: Sizes.sm,
    overflow: "hidden",
    marginBottom: Sizes.sm,
  },
  cardContent: { padding: Sizes.sm },
  cardRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },

  // Order
  orderCard: {
    backgroundColor: Colors.Surface,
    borderRadius: Sizes.sm,
    padding: Sizes.md,
    marginBottom: Sizes.sm,
  },
  orderHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  orderList: { paddingHorizontal: Sizes.md, paddingTop: Sizes.sm },

  // Cart
  cartItem: { flexDirection: "row", padding: Sizes.sm, backgroundColor: Colors.Surface, borderRadius: Sizes.sm, marginBottom: Sizes.sm },
  cartItemContent: { flex: 1, marginLeft: Sizes.sm },
  cartItemRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },

  // Checkout
  checkoutSkeleton: { padding: Sizes.md },
  checkoutDivider: { height: 1, backgroundColor: Colors.Border, marginVertical: Sizes.md },

  // Chat
  chatMessage: { flexDirection: "row", alignItems: "flex-start", padding: Sizes.md },
});
