import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { showToast } from "@/components/ui/Toast";
import { Colors, Sizes } from "@/utils";
import { TProduct } from "@/utils/api/request";
import { formatVND } from "@/utils/helpers";
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetFlatList,
  BottomSheetFooter,
  BottomSheetFooterProps,
  BottomSheetModal,
} from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import React, { createRef, useCallback, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCarts } from "../modules/useCarts";
import { useCartMutations } from "../modules/useCartMutations";
import { HomeCartItem } from "./HomeCartItem";

export const cartBottomSheetModalRef = createRef<BottomSheetModal>();
const snapPoints = ["40%", "60%", "80%"];

type TCartItem = {
  productId: TProduct;
  quantity: number;
  _id: string;
  createdAt: Date;
  updatedAt: Date;
};

export function HomeCart() {
  const { data, refetch, isFetching } = useCarts();
  const carts: TCartItem[] = (data?.items ?? []) as TCartItem[];
  const { clearCart } = useCartMutations();
  const { bottom } = useSafeAreaInsets();

  const totalCarts = useMemo(() => {
    return (carts ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0);
  }, [carts]);

  const totalPrice = useMemo(() => {
    return (carts ?? []).reduce((sum, item) => {
      const price = item?.productId?.price ?? 0;
      const qty = item?.quantity ?? 0;
      return sum + qty * price;
    }, 0);
  }, [carts]);

  // ✅ Khi mở sheet / kéo sheet => refetch giỏ để UI luôn mới
  const handleSheetChanges = useCallback(
    async (index: number) => {
      // index >= 0 nghĩa là sheet đang mở
      if (index >= 0) {
        try {
          await refetch?.();
        } catch (e) {
          console.log("refetch cart error", e);
        }
      }
    },
    [refetch]
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
    ),
    []
  );

  const handleClearCart = useCallback(() => {
    if (!carts.length || clearCart.isPending) return;

    Alert.alert(
      "Xóa toàn bộ giỏ hàng",
      "Bạn chắc chắn muốn xóa tất cả sản phẩm khỏi giỏ hàng?",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa toàn bộ",
          style: "destructive",
          onPress: () =>
            clearCart.mutate(undefined, {
              onSuccess: () => showToast("Đã xóa toàn bộ giỏ hàng", "success"),
              onError: () => showToast("Không thể xóa giỏ hàng", "error"),
            }),
        },
      ]
    );
  }, [carts.length, clearCart]);

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: Sizes.xs,
            paddingTop: Sizes.md,
            paddingBottom: bottom + Sizes.md,
            backgroundColor: Colors.Background,
            elevation: 5,
          }}
        >
          <View style={{ position: "relative" }}>
            <View
              style={{
                position: "absolute",
                backgroundColor: Colors.Primary,
                right: -5,
                top: -5,
                width: Sizes.wpx(12),
                height: Sizes.wpx(12),
                borderRadius: Sizes.wpx(6),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: Colors.Background, fontSize: Sizes.xs }}>
                {totalCarts}
              </Text>
            </View>
            <Icon
              type="material"
              name="shopping-cart"
              size={Sizes["2xl"]}
              color={Colors.Primary}
            />
          </View>

          <View style={{ flexDirection: "row", gap: Sizes.md, alignItems: "center" }}>
            <Text style={{ color: Colors.Primary, fontSize: Sizes.wpx(16) }}>
              {formatVND(totalPrice)}đ
            </Text>

            <TouchableOpacity
              onPress={async () => {
                if (totalPrice <= 0) return;

                // ✅ đảm bảo cart mới nhất trước khi qua checkout
                try {
                  await refetch?.();
                } catch {}

                router.push("/checkout");
                cartBottomSheetModalRef?.current?.close();
              }}
              style={{
                backgroundColor: Colors.Primary,
                borderRadius: Sizes["2xs"],
                paddingHorizontal: Sizes.md,
                paddingVertical: Sizes.xs,
                opacity: isFetching ? 0.7 : 1,
              }}
              disabled={isFetching}
            >
              <Text style={{ fontWeight: "500", color: Colors.Background }}>
                {isFetching ? "Đang tải..." : "Thanh toán"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </BottomSheetFooter>
    ),
    [bottom, totalCarts, totalPrice, refetch, isFetching]
  );

  const renderEmptyComponent = useCallback(() => {
    return (
      <View
        style={{
          backgroundColor: Colors.Background,
          paddingVertical: Sizes.xl,
          paddingHorizontal: Sizes.sm,
          borderRadius: Sizes.xs,
          gap: Sizes.sm,
          alignItems: "center",
        }}
      >
        <Icon type="ion" name="fast-food" color={Colors.Primary} size={Sizes.xl} />
        <Text>Giỏ hàng trống</Text>
      </View>
    );
  }, []);

  return (
    <BottomSheetModal
      ref={cartBottomSheetModalRef}
      onChange={handleSheetChanges}
      enableDynamicSizing={false}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      footerComponent={renderFooter}
    >
      <BottomSheetFlatList<TCartItem>
        data={carts ?? []}
        keyExtractor={(item: TCartItem, index: number) => item._id + index}
        renderItem={({ item: cart }: { item: TCartItem }) => {
          // ⚠️ Lưu ý: Xoá/giảm số lượng nằm trong HomeCartItem.
          // Mình sẽ sửa HomeCartItem để invalidate/refetch ngay (bạn gửi file đó là xong).
          return <HomeCartItem cart={cart} />;
        }}
        contentContainerStyle={styles.contentContainer}
        ListHeaderComponent={
          carts.length ? (
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Giỏ hàng</Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Xóa toàn bộ giỏ hàng"
                disabled={clearCart.isPending}
                onPress={handleClearCart}
                style={styles.clearButton}
              >
                <Icon
                  type="evil"
                  name="trash"
                  size={Sizes.lg}
                  color="#C62828"
                />
                <Text style={styles.clearButtonText}>
                  {clearCart.isPending ? "Đang xóa..." : "Xóa toàn bộ"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
        ListEmptyComponent={renderEmptyComponent}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    padding: Sizes.md,
    paddingBottom: Sizes.wpx(65),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: Sizes.xs,
  },
  headerTitle: {
    color: Colors.Primary,
    fontSize: Sizes.wpx(18),
    fontWeight: "600",
  },
  clearButton: {
    minHeight: Sizes.wpx(36),
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.wpx(4),
    paddingHorizontal: Sizes.xs,
    borderRadius: Sizes.wpx(6),
    backgroundColor: "#FFEBEE",
  },
  clearButtonText: {
    color: "#C62828",
    fontWeight: "600",
  },
});
