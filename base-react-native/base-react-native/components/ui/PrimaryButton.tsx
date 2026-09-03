import { Pressable } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Shadows, Typography } from "@/utils";
import * as Haptics from "expo-haptics";
import { ActivityIndicator, StyleSheet, ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function PrimaryButton({ label, onPress, loading, disabled, style }: PrimaryButtonProps) {
  const { t } = useTranslation();
  const isDisabled = disabled || loading;
  const translatedLabel = t(label);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={translatedLabel}
      disabled={isDisabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        Shadows.soft,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={Colors.OnPrimary} /> : <Text style={styles.label}>{translatedLabel}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: Colors.Secondary,
  },
  pressed: { opacity: 0.9, transform: [{ translateY: 1 }] },
  disabled: { opacity: 0.55 },
  label: {
    color: Colors.OnPrimary,
    fontFamily: Typography.semibold,
    fontSize: 15,
    letterSpacing: 0.2,
  },
});
