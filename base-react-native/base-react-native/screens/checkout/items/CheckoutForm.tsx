import { Input } from "@/elements";
import { Colors, Sizes } from "@/utils";
import { getSelectedAddress } from "@/utils/address-storage";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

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
        }}
        textInputProps={{
          keyboardType: "phone-pad",
        }}
      />

      <View style={styles.field}>
        <Text style={styles.label}>
          Địa chỉ giao hàng<Text style={styles.required}> *</Text>
        </Text>

        <TouchableOpacity
          style={styles.addressButton}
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
    backgroundColor: Colors.Background,
    padding: Sizes.sm,
    borderRadius: Sizes.xs,
    gap: Sizes.sm,
  },
  field: {
    gap: Sizes.xs / 2,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
  },
  required: {
    color: "#e53935",
  },
  addressButton: {
    borderWidth: 1,
    borderColor: "#dddddd",
    borderRadius: Sizes.xs,
    paddingHorizontal: Sizes.sm,
    paddingVertical: Sizes.sm,
    backgroundColor: "#ffffff",
    minHeight: 44,
    justifyContent: "space-between",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chevron: { color: "#999", fontSize: 18 },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: "#111111",
  },
  addressPlaceholderText: {
    flex: 1,
    fontSize: 14,
    color: "#9e9e9e",
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: "#e53935",
  },
});
