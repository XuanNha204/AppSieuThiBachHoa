import { Colors, Sizes } from "@/utils";
import React from "react";
import { Controller, useFormContext } from "react-hook-form";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { TCheckoutForm } from "../Checkout";

const METHODS = [
  { label: "Tiền mặt", value: "cash" as const, icon: "💵" },
  { label: "Chuyển khoản", value: "bank" as const, icon: "🏦" },
  { label: "MoMo", value: "momo" as const, icon: "📱" },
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
                  style={[
                    styles.item,
                    active && styles.itemActive,
                  ]}
                >
                  <Text style={styles.icon}>{item.icon}</Text>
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
    backgroundColor: Colors.Background,
    padding: Sizes.sm,
    borderRadius: Sizes.xs,
  },
  title: {
    fontSize: Sizes.md,
    fontWeight: "600",
    marginBottom: Sizes.sm,
  },
  list: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: Sizes.xs,
  },
  item: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Sizes.sm,
    paddingHorizontal: Sizes.sm,
    borderRadius: Sizes.xs,
    borderWidth: 1,
    borderColor: Colors.Border,
    justifyContent: "center",
  },
  itemActive: {
    borderColor: Colors.Primary,
  },
  icon: {
    marginRight: 4,
    fontSize: Sizes.md,
  },
  text: {
    fontSize: Sizes.sm,
    color: Colors.Secondary,
  },
  textActive: {
    color: Colors.Primary,
    fontWeight: "600",
  },
});
