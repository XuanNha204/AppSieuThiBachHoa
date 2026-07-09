import { Icon } from "@/elements";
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
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCarts } from "../modules/useCarts";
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
                {isFetching ? "Đang tải..." : "Giao hàng"}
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
});
