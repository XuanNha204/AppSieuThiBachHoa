import { translateText } from "@/i18n";
import React from "react";
import {
  TextInput as NativeTextInput,
  TextInputProps,
} from "react-native";
import { useTranslation } from "react-i18next";

export const TextInput = React.forwardRef<NativeTextInput, TextInputProps>(
  ({ placeholder, accessibilityLabel, ...props }, ref) => {
    useTranslation();

    return (
      <NativeTextInput
        ref={ref}
        placeholder={placeholder ? translateText(placeholder) : undefined}
        accessibilityLabel={
          accessibilityLabel ? translateText(accessibilityLabel) : undefined
        }
        {...props}
      />
    );
  }
);

TextInput.displayName = "LocalizedTextInput";
