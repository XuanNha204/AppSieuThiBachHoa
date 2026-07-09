import { ChangePassword } from "@/screens/account/ChangePassword";
import { Stack } from "expo-router";
import React from "react";

export default function AccountChangePasswordScreen() {
  return (
    <>
      <Stack.Screen
        options={{
          title: "Đổi mật khẩu",
          headerTitleAlign: "center",
        }}
      />
      <ChangePassword />
    </>
  );
}
