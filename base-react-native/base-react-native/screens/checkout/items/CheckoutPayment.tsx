import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import React from "react";
import { Controller, useFormContext } from "react-hook-form";
import {
  StyleSheet,
  View,
} from "react-native";
import type { TCheckoutForm } from "../Checkout";

const METHODS = [
  { label: "Tiền mặt", value: "cash" as const, icon: "credit-card" as const },
  { label: "Ngân hàng", value: "bank" as const, icon: "briefcase" as const },
  { label: "MoMo", value: "momo" as const, icon: "smartphone" as const },
];

export function CheckoutPayment() {
  const { control } = useFormContext<TCheckoutForm>();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Phương thức thanh toán</Text>

      <Controller
        control={control}
        name="paymentMethod"
        defaultValue="cash"
        render={({ field: { value, onChange } }) => (
          <View style={styles.list}>
            {METHODS.map((item) => {
              const active = value === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  onPress={() => onChange(item.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={item.label}
                  style={[
                    styles.item,
                    active && styles.itemActive,
                  ]}
                >
                  <Icon type="feather" name={item.icon} size={20} color={active ? Colors.OnPrimary : Colors.Primary} />
                  <Text
                    style={[
                      styles.text,
                      active && styles.textActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.Surface,
    padding: Sizes.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.Border,
    ...Shadows.soft,
  },
  title: {
    fontSize: Sizes.md,
    fontFamily: Typography.heading,
    marginBottom: Sizes.sm,
  },
  list: {
    flexDirection: "column",
    gap: Sizes.xs,
  },
  item: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingVertical: Sizes.sm,
    paddingHorizontal: Sizes.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    justifyContent: "center",
  },
  itemActive: {
    borderColor: Colors.Primary,
    backgroundColor: Colors.Primary,
  },
  text: {
    fontSize: Sizes.sm,
    color: Colors.Text,
    fontFamily: Typography.medium,
    marginLeft: 10,
  },
  textActive: {
    color: Colors.OnPrimary,
    fontFamily: Typography.semibold,
  },
});
