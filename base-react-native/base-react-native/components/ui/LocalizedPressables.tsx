import { translateText } from "@/i18n";
import React from "react";
import {
  Pressable as NativePressable,
  PressableProps,
  TouchableOpacity as NativeTouchableOpacity,
  TouchableOpacityProps,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

export const Pressable = React.forwardRef<View, PressableProps>(
  ({ accessibilityLabel, accessibilityHint, ...props }, ref) => {
    useTranslation();
    return (
      <NativePressable
        ref={ref}
        accessibilityLabel={
          accessibilityLabel ? translateText(accessibilityLabel) : undefined
        }
        accessibilityHint={
          accessibilityHint ? translateText(accessibilityHint) : undefined
        }
        {...props}
      />
    );
  }
);

Pressable.displayName = "LocalizedPressable";

export const TouchableOpacity = React.forwardRef<View, TouchableOpacityProps>(
  ({ accessibilityLabel, accessibilityHint, ...props }, ref) => {
    useTranslation();
    return (
      <NativeTouchableOpacity
        ref={ref}
        accessibilityLabel={
          accessibilityLabel ? translateText(accessibilityLabel) : undefined
        }
        accessibilityHint={
          accessibilityHint ? translateText(accessibilityHint) : undefined
        }
        {...props}
      />
    );
  }
);

TouchableOpacity.displayName = "LocalizedTouchableOpacity";
