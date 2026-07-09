import { Address } from "@/screens/account/Address";
import { Stack } from "expo-router";
import React from "react";

export default function AccountAddressScreen() {
  return (
    <>
      <Stack.Screen
        options={{
          title: "Địa chỉ giao hàng",
          headerTitleAlign: "center",
        }}
      />
      <Address />
    </>
  );
}
