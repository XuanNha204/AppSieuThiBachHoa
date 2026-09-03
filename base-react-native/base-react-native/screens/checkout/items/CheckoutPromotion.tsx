import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
 // screens/checkout/items/CheckoutPromotion.tsx
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { TPromotion } from "@/utils/api/request";
import { formatVND } from "@/utils/helpers";
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import dayjs from "dayjs";
import React, { createRef, useCallback, useMemo } from "react";
import { useController } from "react-hook-form";
import {
  StyleSheet,
  View,
} from "react-native";
import { useCarts } from "../../home/modules/useCarts";
import { usePromotion } from "../modules/usePromotion";

export const promotionBottomSheetModalRef = createRef<BottomSheetModal>();
const snapPoints = ["65%", "85%"];

// --------- helper số ----------
function toNum(v: any): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return v;
  return Number(String(v).replace(/[^\d.-]/g, "")) || 0;
}

// ✅ Tính tổng tiền giỏ hàng đúng: lấy từ productId.price
function getCartTotal(cart: any): number {
  if (!cart) return 0;

  const arr =
    cart.items ||
    cart.products ||
    cart.carts ||
    cart.cartItems ||
    cart.data ||
    [];

  if (!Array.isArray(arr)) return 0;

  return arr.reduce((sum, item) => {
    const price =
      toNum(item.price) ||
      toNum(item.unitPrice) ||
      toNum(item.salePrice) ||
      // lấy từ product / productId trong cart
      toNum(item.product?.price) ||
      toNum(item.productId?.price);

    const qty =
      toNum(item.quantity) ||
      toNum(item.qty) ||
      toNum(item.amount) ||
      1;

    return sum + price * qty;
  }, 0);
}

export function CheckoutPromotion() {
  const { data: promotionData } = usePromotion();
  const { data: cart } = useCarts();
  const cartTotal = useMemo(() => getCartTotal(cart), [cart]);

  const {
    field: { value, onChange },
  } = useController({ name: "promotionCode" });

  const activePromotions = promotionData?.activePromotions ?? [];
  const expiredPromotions = promotionData?.expiredPromotions ?? [];

  // chọn / bỏ chọn voucher
  const choosePromotion = (promo: TPromotion, disabled: boolean) => {
    if (disabled) return;

    // chọn lại voucher đang chọn -> bỏ chọn
    if (value === promo.code) {
      onChange("");
    } else {
      onChange(promo.code);
    }
    promotionBottomSheetModalRef?.current?.close();
  };

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
      />
    ),
    []
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.headerText}>Chọn voucher</Text>
    </View>
  );

  const renderItem = (promotion: TPromotion) => {
    const now = dayjs();
    const end = promotion.endAt ? dayjs(promotion.endAt) : null;
    const isExpired =
      !promotion.active ||
      promotion.quantity <= 0 ||
      (end && end.isBefore(now));

    const minOrder = toNum(promotion.minOrderAmount ?? 0);
    const meetsMin = cartTotal >= minOrder;
    const disabledByMin = minOrder > 0 && !meetsMin;
    const disabled = isExpired || disabledByMin;

    const isSelected = value === promotion.code;

    const handleConditionPress = () => {
      Alert.alert(
        "Điều kiện sử dụng",
        promotion.userCondition ||
          "Áp dụng theo điều kiện của chương trình."
      );
    };

    return (
      <TouchableOpacity
        key={promotion._id}
        activeOpacity={disabled ? 1 : 0.9}
        onPress={() => choosePromotion(promotion, disabled)}
        style={[
          styles.card,
          disabled && { opacity: 0.4 },
          isSelected && !disabled && styles.cardSelected,
        ]}
      >
        {/* Cột trái: block cam */}
        <View style={styles.left}>
          <Text style={styles.discountText}>
            {promotion.discountType === "fixed"
              ? `${formatVND(promotion.discountValue)}đ`
              : `${promotion.discountValue}%`}
          </Text>
        </View>

        {/* Cột phải */}
        <View style={styles.right}>
          <Text style={styles.code}>{promotion.code}</Text>

          <View style={styles.tag}>
            <Text style={styles.tagText}>Ưu đãi có hạn</Text>
          </View>

          <Text style={styles.note}>
            Đơn tối thiểu:{" "}
            {minOrder ? `${formatVND(minOrder)}đ` : "Không giới hạn"}
          </Text>

          {/* userCondition hiển thị khi mở "Điều kiện" nên ở dưới gọn lại */}
          {promotion.userCondition ? (
            <Text
              numberOfLines={1}
              style={styles.userConditionPreview}
            >
              {promotion.userCondition}
            </Text>
          ) : null}

          {/* dòng ngày hết hạn + nút Điều kiện */}
          <View style={styles.expireRow}>
            <Text style={styles.expired}>
              Ngày hết hạn:{" "}
              {promotion.endAt
                ? dayjs(promotion.endAt).format("DD/MM/YYYY")
                : "Không giới hạn"}
            </Text>

            <TouchableOpacity onPress={handleConditionPress}>
              <Text style={styles.conditionLink}>Điều kiện</Text>
            </TouchableOpacity>
          </View>

          {!isExpired && disabledByMin && (
            <Text style={styles.warnText}>
              Đơn hiện tại chưa đủ điều kiện sử dụng
            </Text>
          )}
          {isExpired && (
            <Text style={styles.expiredText}>
              Voucher đã hết hạn / hết lượt sử dụng
            </Text>
          )}
        </View>

        {/* Tick chọn */}
        <View
          style={[
            styles.tick,
            {
              borderColor: isSelected ? Colors.Primary : Colors.Border,
              backgroundColor: isSelected
                ? Colors.Primary
                : Colors.Background,
            },
          ]}
        >
          <Icon
            type="feather"
            name="check"
            size={16}
            color={isSelected ? Colors.Background : Colors.Border}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <>
      {/* nút mở bottom sheet */}
      <TouchableOpacity
        onPress={() => promotionBottomSheetModalRef.current?.present()}
        style={styles.btnOpen}
      >
        <Icon type="entypo" name="shop" color={Colors.Primary} />
        <Text style={{ flex: 1 }}>
          {value ? `Voucher: ${value}` : "Thêm voucher"}
        </Text>
        <Icon
          type="entypo"
          name="chevron-right"
          color={Colors.Placeholder_input}
        />
      </TouchableOpacity>

      <BottomSheetModal
        ref={promotionBottomSheetModalRef}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        backdropComponent={renderBackdrop}
      >
        <BottomSheetScrollView
          style={{ paddingBottom: 20 }}
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          {renderHeader()}

          {activePromotions.map(renderItem)}

          {expiredPromotions.length > 0 && (
            <Text style={styles.sectionLabel}>
              Voucher không còn hiệu lực
            </Text>
          )}

          {expiredPromotions.map(renderItem)}

          {activePromotions.length === 0 &&
            expiredPromotions.length === 0 && (
              <Text style={styles.emptyText}>
                Hiện không có voucher nào.
              </Text>
            )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  btnOpen: {
    backgroundColor: Colors.Surface,
    padding: Sizes.md,
    borderRadius: Radius.lg,
    ...Shadows.soft,
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.sm,
    borderWidth: 1,
    borderColor: Colors.Border,
  },
  header: {
    paddingVertical: Sizes.sm,
    alignItems: "center",
  },
  headerText: {
    fontSize: Sizes.md,
    fontFamily: Typography.heading,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.Surface,
    borderRadius: Radius.lg,
    marginHorizontal: Sizes.sm,
    marginBottom: Sizes.sm,
    borderWidth: 1,
    borderColor: Colors.Border,
    padding: Sizes.sm,
    ...Shadows.soft,
  },
  cardSelected: {
    borderColor: Colors.Primary,
    borderWidth: 1.5,
  },
  left: {
    width: 80,
    height: 80,
    borderRadius: Radius.md,
    backgroundColor: Colors.Primary,
    alignItems: "center",
    justifyContent: "center",
  },
  discountText: {
    color: Colors.OnPrimary,
    fontFamily: Typography.bold,
    fontSize: Sizes.md,
  },
  right: {
    flex: 1,
    marginHorizontal: Sizes.sm,
    gap: 3,
  },
  code: { fontFamily: Typography.semibold, fontSize: Sizes.sm, color: Colors.Text },
  tag: {
    borderColor: Colors.Primary,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  tagText: {
    color: Colors.Primary,
    fontSize: Sizes.xs,
  },
  note: { fontSize: Sizes.xs },
  userConditionPreview: {
    fontSize: Sizes.xs,
    color: Colors.Placeholder_input,
  },
  expireRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  expired: { fontSize: Sizes.xs, flex: 1 },
  conditionLink: {
    fontSize: Sizes.xs,
    color: Colors.Primary,
    fontFamily: Typography.medium,
  },
  warnText: { fontSize: Sizes.xs, color: Colors.Warning },
  expiredText: { fontSize: Sizes.xs, color: Colors.Placeholder_input },
  tick: {
    width: 24,
    height: 24,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  sectionLabel: {
    fontFamily: Typography.medium,
    marginLeft: Sizes.sm,
    marginTop: Sizes.sm,
  },
  emptyText: {
    textAlign: "center",
    marginTop: Sizes.lg,
    color: Colors.Placeholder_input,
    fontSize: Sizes.sm,
  },
});
