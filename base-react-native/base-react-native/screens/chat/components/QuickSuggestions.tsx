import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Sizes, Typography } from "@/utils";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Icon } from "@/elements";

type Props = {
  suggestions: string[];
  onPress: (text: string) => void;
  disabled?: boolean;
};

export function QuickSuggestions({ suggestions, onPress, disabled }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Icon type="ion" name="bulb-outline" size={16} color={Colors.Accent} />
        <Text style={styles.label}>Gợi ý cho bạn</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {suggestions.map((s, i) => (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Gợi ý: ${s}`}
            key={i}
            style={[styles.chip, disabled && styles.chipDisabled]}
            onPress={() => onPress(s)}
            disabled={disabled}
            activeOpacity={0.7}
          >
            <Icon type="ion" name="chatbubble-outline" size={14} color={Colors.Primary} />
            <Text style={styles.chipText}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: Sizes["2xs"],
    paddingHorizontal: Sizes.sm,
  },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  label: {
    fontSize: 13,
    color: Colors.TextMuted,
    fontFamily: Typography.semibold,
  },
  scroll: {
    gap: 8,
    paddingRight: Sizes.md,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    backgroundColor: Colors.Surface,
    borderWidth: 1,
    borderColor: Colors.Border,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipText: {
    fontSize: 13,
    color: Colors.Text,
    fontFamily: Typography.medium,
  },
});
