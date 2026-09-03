import { Pressable } from "@/components/ui/LocalizedPressables";
import { Icon } from "@/elements";
import { AppLanguage, setAppLanguage } from "@/i18n";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "./LocalizedText";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { i18n, t } = useTranslation();
  const currentLanguage: AppLanguage = i18n.language === "en" ? "en" : "vi";

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t("Ngôn ngữ")}
      style={[styles.wrapper, Shadows.soft, compact && styles.wrapperCompact]}
    >
      {!compact && (
        <View
          style={styles.iconWrap}
          importantForAccessibility="no-hide-descendants"
        >
          <Icon
            type="material"
            name="language"
            size={Sizes.lg}
            color={Colors.Primary}
          />
        </View>
      )}
      {(["vi", "en"] as AppLanguage[]).map((language) => {
        const selected = language === currentLanguage;
        const label = language === "vi" ? "VI" : "EN";

        return (
          <Pressable
            key={language}
            accessibilityRole="radio"
            accessibilityLabel={
              language === "vi" ? t("Tiếng Việt") : t("English")
            }
            accessibilityState={{ selected }}
            onPress={() => void setAppLanguage(language)}
            style={({ pressed }) => [
              styles.option,
              compact && styles.optionCompact,
              selected && styles.optionSelected,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.optionText,
                selected && styles.optionTextSelected,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    minHeight: 52,
    padding: Sizes["2xs"],
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes["2xs"],
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.Border,
    backgroundColor: "rgba(255,252,245,0.94)",
  },
  wrapperCompact: {
    minHeight: 44,
    padding: Sizes["3xs"],
  },
  iconWrap: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  option: {
    minWidth: 48,
    minHeight: 40,
    paddingHorizontal: Sizes.xs,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.pill,
  },
  optionCompact: {
    minWidth: 44,
    minHeight: 36,
  },
  optionSelected: {
    backgroundColor: Colors.Primary,
  },
  optionText: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.bold,
  },
  optionTextSelected: {
    color: Colors.OnPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
});
