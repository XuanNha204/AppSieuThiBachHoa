import { Profile } from "@/screens/account/Profile";
import { Stack } from "expo-router";
import React from "react";

export default function AccountProfileScreen() {
  return (
    <>
      <Stack.Screen
        options={{
          title: "Thông tin cá nhân",
          headerTitleAlign: "center",
        }}
      />
      <Profile />
    </>
  );
}
