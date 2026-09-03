import { ChangePassword } from "@/screens/account/ChangePassword";
import { Stack } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";

export default function AccountChangePasswordScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen
        options={{
          title: t("Đổi mật khẩu"),
          headerTitleAlign: "center",
        }}
      />
      <ChangePassword />
    </>
  );
}
