import { Colors, Sizes } from "@/utils";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Icon } from "@/elements";

type Props = {
  suggestions: string[];
  onPress: (text: string) => void;
  disabled?: boolean;
};

export function QuickSuggestions({ suggestions, onPress, disabled }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>💡 Gợi ý cho bạn:</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {suggestions.map((s, i) => (
          <TouchableOpacity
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
  label: {
    fontSize: 13,
    color: "#888",
    marginBottom: 6,
    fontWeight: "500",
  },
  scroll: {
    gap: 8,
    paddingRight: Sizes.md,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFF5F3",
    borderWidth: 1,
    borderColor: "#FFD4CC",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipText: {
    fontSize: 13,
    color: "#333",
    fontWeight: "500",
  },
});
