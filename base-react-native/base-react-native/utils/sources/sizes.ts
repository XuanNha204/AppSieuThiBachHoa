import { Dimensions } from "react-native";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";

const DESIGN_WIDTH = 375;
export const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } =
  Dimensions.get("window");

export const wpx = (size: number) => {
  const percent = (size / DESIGN_WIDTH) * 100;
  return wp(`${percent}%`);
};

export const Sizes = {
  wpx: (value: number) => wpx(value),
  px: 1,
  "3xs": wpx(4),
  "2xs": wpx(6),
  xs: wpx(8),
  sm: wpx(12),
  md: wpx(16),
  lg: wpx(20),
  xl: wpx(24),
  "2xl": wpx(32),
  "3xl": wpx(40),
  "4xl": wpx(48),
  "5xl": wpx(64),
  "6xl": wpx(80),
  "7xl": wpx(96),
};
