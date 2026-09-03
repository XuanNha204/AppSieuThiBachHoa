import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React from "react";
import { FormProvider, useForm } from "react-hook-form";
import {
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCarts } from "../home/modules/useCarts";
import { CheckoutCart } from "./items/CheckoutCart";
import { CheckoutDetail } from "./items/CheckoutDetail";
import { CheckoutForm } from "./items/CheckoutForm";
import { CheckoutPayment } from "./items/CheckoutPayment";
import { CheckoutPromotion } from "./items/CheckoutPromotion";

export type TCheckoutForm = {
  promotionCode: string;
  note: string;
  address: string;
  phone: string;
  paymentMethod: "cash" | "bank" | "momo";
};

function toNum(v: any): number | null {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^\d.-]/g, ""));
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

function getCartTotal(cart: any): number {
  if (!cart) return 0;

  const candidates = [
    cart.totalPrice,
    cart.total,
    cart.grandTotal,
    cart.totalAmount,
    cart?.summary?.totalPrice,
    cart?.summary?.total,
  ];

  for (const v of candidates) {
    const n = toNum(v);
    if (n !== null) return n;
  }

  const arr =
    cart.items ||
    cart.products ||
    cart.carts ||
    cart.cartItems ||
    cart.data ||
    [];

  if (Array.isArray(arr)) {
    return arr.reduce((sum, item) => {
      const price =
        toNum(item.price) ??
        toNum(item.unitPrice) ??
        toNum(item.salePrice) ??
        0;
      const qty =
        toNum(item.quantity) ??
        toNum(item.qty) ??
        toNum(item.amount) ??
        1;
      return sum + price * qty;
    }, 0);
  }

  return 0;
}

export function Checkout() {
  const { data: cart } = useCarts();
  const { bottom } = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const form = useForm<TCheckoutForm>({
    defaultValues: {
      promotionCode: "",
      note: "",
      address: "",
      phone: "",
      paymentMethod: "cash",
    },
    mode: "all",
  });

  const onSubmit = async (formData: TCheckoutForm) => {
    const { paymentMethod, ...rest } = formData;

    const body = {
      ...rest,
      cartId: cart?._id as string,
    };

    if (paymentMethod === "momo") {
      Alert.alert("Thông báo", "Thanh toán MoMo đang được phát triển.");
      return;
    }

    try {
      const res: any = await REQUEST_API.checkout(body);

      const order =
        res?.data?.order ||
        res?.data ||
        res?.order ||
        res;

      let totalAmount =
        toNum(order?.totalPrice) ??
        toNum(order?.total) ??
        toNum(order?.grandTotal) ??
        toNum(order?.amount) ??
        null;

      if (totalAmount === null) totalAmount = getCartTotal(cart);
      if (!Number.isFinite(totalAmount)) totalAmount = 0;
      totalAmount = Math.round(totalAmount);

      // ✅ KHÔNG refresh orders ở đây nữa
      // Đơn hàng mới tạo sẽ có status = 'pending'
      // Khi thanh toán thành công (webhook), backend sẽ update status thành 'paid'
      // và frontend sẽ nhận event qua WebSocket để refresh
      await queryClient.invalidateQueries({ queryKey: ["APP", "CARTS"] });
      await queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });

      const orderId =
        order?._id ||
        res?.data?._id ||
        res?.order?._id ||
        res?._id ||
        "";

      if (paymentMethod === "bank") {
        router.push(`/checkout-qr?amount=${totalAmount}&orderId=${orderId}`);
      } else {
        router.replace("/(tabs)/order");
      }
    } catch (error: any) {
      console.log("error checkout ~ ", error?.response?.data || error);
      Alert.alert("Lỗi", "Không thể đặt đơn, vui lòng thử lại sau.");
    }
  };

  return (
    <FormProvider {...form}>
      <View style={{ flex: 1 }}>
        <ScrollView
          style={styles.container}
          contentContainerStyle={{
            gap: Sizes.md,
            paddingBottom: Sizes["2xl"],
          }}
        >
          <CheckoutForm />
          <CheckoutPromotion />
          <CheckoutPayment />
          <CheckoutCart />
          <CheckoutDetail />
        </ScrollView>

        <View
          style={{
            paddingVertical: Sizes.sm,
            paddingHorizontal: Sizes.sm,
            paddingBottom: bottom + Sizes.sm,
            backgroundColor: Colors.Background,
          }}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Đặt đơn"
            onPress={form.handleSubmit(onSubmit)}
            style={{
              backgroundColor: Colors.Secondary,
              alignItems: "center",
              justifyContent: "center",
              minHeight: 52,
              borderRadius: Radius.md,
              ...Shadows.soft,
            }}
          >
            <Text style={{ color: Colors.OnPrimary, fontSize: Sizes.md, fontFamily: Typography.semibold }}>
              Đặt đơn
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  container: { padding: Sizes.sm, backgroundColor: Colors.Background },
});
