import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Colors, Sizes } from "@/utils";
import React, { useState } from "react";
import { useController, UseControllerProps } from "react-hook-form";
import {
    LayoutAnimation,
    Platform,
    StyleSheet,
    TextInputContentSizeChangeEvent,
    UIManager,
    View,
} from "react-native";
import { InputError, InputLabel } from "./items";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Props = {
  label?: string;
  placeholder?: string;
  renderIconLeft?: () => React.ReactElement;
  renderIconRight?: () => React.ReactElement;
  maxLines?: number; // mặc định 5
} & UseControllerProps;

export function TextArea(props: Props) {
  const {
    label,
    placeholder,
    renderIconLeft,
    renderIconRight,
    maxLines = 5,
    ...useControllerProps
  } = props;

  const {
    field: { value, onChange },
    fieldState: { error },
  } = useController(useControllerProps);

  const [height, setHeight] = useState(40);

  const onContentSizeChange = (e: TextInputContentSizeChangeEvent) => {
    const newHeight = e.nativeEvent.contentSize.height;

    const maxHeight = 20 * maxLines; // mỗi line khoảng 20px (RN tính theo fontSize)

    const finalHeight = Math.min(newHeight, maxHeight);

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setHeight(finalHeight);
  };

  return (
    <View>
      <InputLabel
        label={label}
        required={!!useControllerProps.rules?.required}
      />

      <View style={styles.container}>
        {renderIconLeft?.()}

        <TextInput
          multiline
          value={value}
          onChangeText={(t) => onChange(t)}
          placeholder={placeholder}
          placeholderTextColor={Colors.Placeholder_input}
          style={[styles.input, { height }]}
          onContentSizeChange={onContentSizeChange}
          scrollEnabled={height >= 20 * maxLines}
        />

        {renderIconRight?.()}
      </View>

      <InputError message={error?.message} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: Colors.Background,
    borderRadius: Sizes.sm,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: Colors.Border,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingHorizontal: 8,
    paddingTop: 4,
  },
});
