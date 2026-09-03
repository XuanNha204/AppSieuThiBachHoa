import { Profile } from "@/screens/account/Profile";
import { Stack } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";

export default function AccountProfileScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen
        options={{
          title: t("Thông tin cá nhân"),
          headerTitleAlign: "center",
        }}
      />
      <Profile />
    </>
  );
}
