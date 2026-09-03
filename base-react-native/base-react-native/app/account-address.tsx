import { Address } from "@/screens/account/Address";
import { Stack } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";

export default function AccountAddressScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen
        options={{
          title: t("Địa chỉ giao hàng"),
          headerTitleAlign: "center",
        }}
      />
      <Address />
    </>
  );
}
