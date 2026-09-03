import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Colors, Radius, Sizes, Typography } from "@/utils";
import { useController, UseControllerProps } from "react-hook-form";
import { useState } from "react";
import { StyleSheet, TextInputProps, View } from "react-native";
import { InputError, InputLabel } from "./items";
import { useTranslation } from "react-i18next";

const placeholderTextColor = Colors.Placeholder_input;

type Props = {
  label?: string;
  placeholder: string;
  renderIconLeft?: () => React.ReactElement;
  renderIconRight?: () => React.ReactElement;
  textInputProps?: TextInputProps;
  wrapperStyle?: object;
} & UseControllerProps;
export function Input(props: Props) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const {
    label,
    placeholder,
    renderIconLeft,
    renderIconRight,
    textInputProps,
    wrapperStyle,
    ...useControllerProps
  } = props;
  const {
    field: { value, onChange },
    fieldState: { error },
  } = useController(useControllerProps);

  return (
    <View style={wrapperStyle}>
      {label ? (
        <InputLabel
          label={t(label)}
          required={!!useControllerProps.rules?.required}
        />
      ) : null}
      <View style={[styles.field, focused && styles.fieldFocused, !!error && styles.fieldError]}>
        {renderIconLeft?.()}
        <TextInput
          style={styles.input}
          value={value}
          placeholder={t(placeholder)}
          placeholderTextColor={placeholderTextColor}
          {...textInputProps}
          onFocus={(event) => {
            setFocused(true);
            textInputProps?.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            textInputProps?.onBlur?.(event);
          }}
          onChangeText={(text) => onChange(text)}
        />
        {renderIconRight?.()}
      </View>
      <InputError message={error?.message ? t(error.message) : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.Surface,
    borderRadius: Radius.md,
    paddingHorizontal: Sizes.sm,
    borderWidth: 1.5,
    borderColor: Colors.Border,
  },
  fieldFocused: {
    borderColor: Colors.Primary,
    backgroundColor: "#FFFFFF",
  },
  fieldError: {
    borderColor: Colors.Error,
  },
  input: {
    flex: 1,
    color: Colors.Text,
    fontFamily: Typography.body,
    fontSize: 16,
    paddingHorizontal: 8,
  },
});
