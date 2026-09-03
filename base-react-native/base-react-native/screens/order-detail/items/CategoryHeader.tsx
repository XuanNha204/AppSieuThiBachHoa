import { Text } from "@/components/ui/LocalizedText";
// screens/home/items/CategoryHeader.tsx
import { Colors, Sizes } from "@/utils";
import React from "react";
import { StyleSheet, View } from "react-native";

type Props = {
  title: string;
  active?: boolean;
};

export const CategoryHeader: React.FC<Props> = ({ title, active }) => {
  // màu chủ đạo app (xanh) + 1 màu nhấn vàng/cam
  const PRIMARY = Colors.Primary;
  const ACCENT = "#FFC107";

  const mainColor = active ? PRIMARY : "#C8E6C9"; // xanh nhạt khi không active
  const textColor = active ? Colors.Background : "#2E7D32";

  return (
    <View style={styles.wrapper}>
      {/* thanh nhấn phía trên (giống app mẫu) */}
      <View
        style={[
          styles.topLine,
          { backgroundColor: active ? ACCENT : "#E0E0E0" },
        ]}
      />

      {/* ribbon chính */}
      <View style={styles.ribbonRow}>
        <View
          style={[
            styles.leftTriangle,
            {
              borderTopColor: mainColor,
            },
          ]}
        />

        <View style={[styles.center, { backgroundColor: mainColor }]}>
          <Text style={[styles.title, { color: textColor }]} numberOfLines={1}>
            {title}
          </Text>
        </View>

        <View
          style={[
            styles.rightTriangle,
            {
              borderTopColor: mainColor,
            },
          ]}
        />
      </View>

      {/* bóng mờ nhẹ dưới ribbon để nhìn dày dặn hơn */}
      <View style={styles.shadowBar} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingTop: Sizes.xs,
    paddingBottom: Sizes["2xs"],
    backgroundColor: Colors.Background,
  },
  topLine: {
    height: 3,
    marginHorizontal: Sizes.sm,
    borderRadius: 999,
  },
  ribbonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -1,
  },
  center: {
    paddingHorizontal: Sizes.lg,
    paddingVertical: Sizes.xs,
    borderRadius: Sizes.xs,
    justifyContent: "center",
    alignItems: "center",
    minWidth: Sizes.wpx(160),
  },
  title: {
    fontSize: Sizes.sm,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  leftTriangle: {
    width: 0,
    height: 0,
    borderTopWidth: Sizes.md,
    borderRightWidth: Sizes.sm,
    borderBottomWidth: 0,
    borderStyle: "solid",
    backgroundColor: "transparent",
    borderRightColor: "transparent",
  },
  rightTriangle: {
    width: 0,
    height: 0,
    borderTopWidth: Sizes.md,
    borderLeftWidth: Sizes.sm,
    borderBottomWidth: 0,
    borderStyle: "solid",
    backgroundColor: "transparent",
    borderLeftColor: "transparent",
  },
  shadowBar: {
    height: 3,
    marginTop: 2,
    marginHorizontal: Sizes.lg,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.06)",
  },
});
