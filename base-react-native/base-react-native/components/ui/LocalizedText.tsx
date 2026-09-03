import { translateText } from "@/i18n";
import React, { ReactNode } from "react";
import {
  Text as NativeText,
  TextProps,
} from "react-native";
import { useTranslation } from "react-i18next";

function translateNode(node: ReactNode): ReactNode {
  if (typeof node === "string") return translateText(node);
  if (Array.isArray(node)) return node.map(translateNode);
  return node;
}

export const Text = React.forwardRef<NativeText, TextProps>(
  ({ children, accessibilityLabel, ...props }, ref) => {
    useTranslation();

    return (
      <NativeText
        ref={ref}
        accessibilityLabel={
          accessibilityLabel ? translateText(accessibilityLabel) : undefined
        }
        {...props}
      >
        {translateNode(children)}
      </NativeText>
    );
  }
);

Text.displayName = "LocalizedText";
