import { Tabs } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Typography } from "@/utils";

function TabIcon({ children, focused }: { children: ReactNode; focused: boolean }) {
  return <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>{children}</View>;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.Primary,
        tabBarInactiveTintColor: Colors.TextMuted,
        tabBarButton: HapticTab,
        tabBarStyle: {
          position: "absolute",
          left: 14,
          right: 14,
          bottom: 12,
          height: 72,
          paddingBottom: 8,
          paddingTop: 8,
          borderTopWidth: 0,
          borderRadius: Radius.lg,
          backgroundColor: Colors.Surface,
          ...Shadows.floating,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: Typography.semibold,
        },
        sceneStyle: { backgroundColor: Colors.Background, paddingBottom: 76 },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Trang chủ",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <Icon size={22} type="entypo" name="shop" color={color} />
            </TabIcon>
          ),
        }}
      />

      <Tabs.Screen
        name="order"
        options={{
          title: "Đơn hàng",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <Icon size={22} type="entypo" name="shopping-bag" color={color} />
            </TabIcon>
          ),
          headerShown: true,
          headerTitleAlign: "center",
          headerTitle: "Đơn hàng",
          headerStyle: { backgroundColor: Colors.Surface },
          headerShadowVisible: false,
          headerTitleStyle: { color: Colors.Text, fontFamily: Typography.heading },
        }}
      />

      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat AI",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <Icon size={22} type="fa" name="wechat" color={color} />
            </TabIcon>
          ),
          headerShown: true,
          headerTitleAlign: "center",
          headerTitle: "Chat AI",
          headerStyle: { backgroundColor: Colors.Surface },
          headerShadowVisible: false,
          headerTitleStyle: { color: Colors.Text, fontFamily: Typography.heading },
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          title: "Tôi",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <Icon size={22} type="feather" name="user" color={color} />
            </TabIcon>
          ),
          headerShown: true,
          headerTitleAlign: "center",
          headerTitle: "Tài khoản",
          headerStyle: { backgroundColor: Colors.Surface },
          headerShadowVisible: false,
          headerTitleStyle: { color: Colors.Text, fontFamily: Typography.heading },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 38,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: { backgroundColor: Colors.PrimarySoft },
});
