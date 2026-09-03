import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Input } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { getSelectedAddress } from "@/utils/address-storage";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { StyleSheet, View } from "react-native";

export function CheckoutForm() {
  const {
    register,
    setValue,
    watch,
    formState: { errors },
  } = useFormContext<any>();

  const addressValue = watch("address");
  const [selectedAddressText, setSelectedAddressText] = useState<string>("");

  useEffect(() => {
    register("address", {
      required: "Vui lòng chọn địa chỉ giao hàng",
    });
  }, [register]);

  const syncFromStorage = useCallback(async () => {
    const selected = await getSelectedAddress();
    if (selected?.address) {
      setSelectedAddressText(selected.address);
      if (selected.address !== addressValue) {
        setValue("address", selected.address, {
          shouldValidate: true,
          shouldDirty: true,
        });
      }
    } else {
      setSelectedAddressText("");
    }
  }, [addressValue, setValue]);

  useFocusEffect(
    useCallback(() => {
      syncFromStorage();
    }, [syncFromStorage])
  );

  return (
    <View style={styles.container}>
      <Input
        name="phone"
        label="Số điện thoại"
        placeholder="Số điện thoại"
        rules={{
          required: { value: true, message: "Vui lòng nhập số điện thoại" },
          pattern: { value: /^\d{10}$/, message: "validation.phone10" },
        }}
        textInputProps={{
          keyboardType: "phone-pad",
          maxLength: 10,
        }}
      />

      <View style={styles.field}>
        <Text style={styles.label}>
          Địa chỉ giao hàng<Text style={styles.required}> *</Text>
        </Text>

        <TouchableOpacity
          style={styles.addressButton}
          accessibilityRole="button"
          accessibilityLabel="Chọn địa chỉ giao hàng"
          onPress={() => {
            router.push("/account-address");

          }}
        >
          <Text
            style={
              (addressValue || selectedAddressText)
                ? styles.addressText
                : styles.addressPlaceholderText
            }
            numberOfLines={2}
          >
            {addressValue || selectedAddressText || "Chọn địa chỉ giao hàng"}
          </Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        {errors.address?.message ? (
          <Text style={styles.errorText}>{String(errors.address.message)}</Text>
        ) : null}
      </View>

      <Input
        name="note"
        label="Ghi chú"
        placeholder="Ghi chú"
        textInputProps={{
          multiline: true,
          numberOfLines: 3,
        }}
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
    gap: Sizes.sm,
    ...Shadows.soft,
  },
  field: {
    gap: Sizes.xs / 2,
  },
  label: {
    fontSize: 14,
    fontFamily: Typography.semibold,
  },
  required: {
    color: Colors.Error,
  },
  addressButton: {
    borderWidth: 1,
    borderColor: Colors.Border,
    borderRadius: Radius.md,
    paddingHorizontal: Sizes.sm,
    paddingVertical: Sizes.sm,
    backgroundColor: Colors.Surface,
    minHeight: 52,
    justifyContent: "space-between",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chevron: { color: Colors.Primary, fontSize: 22 },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: Colors.Text,
    fontFamily: Typography.body,
  },
  addressPlaceholderText: {
    flex: 1,
    fontSize: 14,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: Colors.Error,
  },
});
