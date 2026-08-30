import { Platform, TextStyle, ViewStyle } from "react-native";

export const Typography = {
  display: "PlayfairDisplay_700Bold",
  heading: "PlayfairDisplay_600SemiBold",
  body: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  fallbackSerif: Platform.select({ ios: "Georgia", android: "serif" }),
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const Shadows: Record<"soft" | "card" | "floating", ViewStyle> = {
  soft: {
    shadowColor: "#173126",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  card: {
    shadowColor: "#173126",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.11,
    shadowRadius: 18,
    elevation: 5,
  },
  floating: {
    shadowColor: "#10291F",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
};

export const TypeStyles: Record<"display" | "title" | "body" | "label", TextStyle> = {
  display: { fontFamily: Typography.display, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: Typography.heading, fontSize: 24, lineHeight: 30 },
  body: { fontFamily: Typography.body, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: Typography.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.3 },
};
