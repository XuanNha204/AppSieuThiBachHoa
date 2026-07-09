import { Colors, Sizes } from "@/utils";
import { useController, UseControllerProps } from "react-hook-form";
import { StyleSheet, TextInput, TextInputProps, View } from "react-native";
import { InputError, InputLabel } from "./items";

const placeholderTextColor = "#717182";

type Props = {
  label?: string;
  placeholder: string;
  renderIconLeft?: () => React.ReactElement;
  renderIconRight?: () => React.ReactElement;
  textInputProps?: TextInputProps;
  wrapperStyle?: object;
} & UseControllerProps;
export function Input(props: Props) {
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
          label={label}
          required={!!useControllerProps.rules?.required}
        />
      ) : null}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: Colors.Background,
          borderRadius: Sizes.sm,
          paddingHorizontal: 8,
          borderWidth: 1,
          borderColor: Colors.Border,
        }}
      >
        {renderIconLeft?.()}
        <TextInput
          style={styles.input}
          value={value}
          placeholder={placeholder}
          placeholderTextColor={placeholderTextColor}
          {...textInputProps}
          onChangeText={(text) => onChange(text)}
        />
        {renderIconRight?.()}
      </View>
      <InputError message={error?.message} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    fontSize: 14,
    paddingHorizontal: 8,
  },
});
