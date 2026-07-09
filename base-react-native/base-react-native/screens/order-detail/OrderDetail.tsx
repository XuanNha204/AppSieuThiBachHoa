import { Sizes } from "@/utils";
import { ScrollView } from "react-native";
import { OrderDetailCart } from "./items/OrderDetailCart";
import { OrderPaymentAction } from "./items/OrderPaymentAction";
import { OrderRecipientInformation } from "./items/OrderRecipientInformation";

export function OrderDetail() {
  return (
    <ScrollView
      style={{ padding: Sizes.sm }}
      contentContainerStyle={{ gap: Sizes.md , paddingBottom: Sizes["3xl"]}}
    >
      <OrderPaymentAction />
      <OrderDetailCart />
      <OrderRecipientInformation />
    </ScrollView>
  );
}
