import { Tabs } from "expo-router";
import { Text, View } from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { Icon } from "@/elements";
import { Colors } from "@/utils";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.Primary,
        tabBarInactiveTintColor: "#9E9E9E",
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 0.5,
          borderTopColor: "#E0E0E0",
          height: 60,
          paddingBottom: 6,
          paddingTop: 6,
          elevation: 8,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Trang chủ",
          tabBarIcon: ({ color, focused }) => (
            <Icon
              size={24}
              type="entypo"
              name="shop"
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="order"
        options={{
          title: "Đơn hàng",
          tabBarIcon: ({ color }) => (
            <Icon size={24} type="entypo" name="shopping-bag" color={color} />
          ),
          headerShown: true,
          headerTitleAlign: "center",
          headerTitle: "Đơn hàng",
          headerStyle: { backgroundColor: Colors.Primary },
          headerTitleStyle: { color: "#fff", fontWeight: "600" },
        }}
      />

      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat AI",
          tabBarIcon: ({ color }) => (
            <Icon size={24} type="fa" name="wechat" color={color} />
          ),
          headerShown: true,
          headerTitleAlign: "center",
          headerTitle: "Chat AI",
          headerStyle: { backgroundColor: Colors.Primary },
          headerTitleStyle: { color: "#fff", fontWeight: "600" },
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          title: "Tôi",
          tabBarIcon: ({ color }) => (
            <Icon size={24} type="feather" name="user" color={color} />
          ),
          headerShown: true,
          headerTitleAlign: "center",
          headerTitle: "Tài khoản",
          headerStyle: { backgroundColor: Colors.Primary },
          headerTitleStyle: { color: "#fff", fontWeight: "600" },
        }}
      />
    </Tabs>
  );
}
