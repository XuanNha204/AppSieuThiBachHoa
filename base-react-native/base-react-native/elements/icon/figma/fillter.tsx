import * as React from "react";
import Svg, { Path } from "react-native-svg";
import { IconProps } from "../icon.type";

export function Fillter({ size = 20, color = "#000" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M6.667 3.333H2M8 12.667H2M9.333 2v2.667M10.667 11.333V14M14 8H8M14 12.667h-3.333M14 3.333H9.333M5.333 6.667v2.666M5.333 8H2"
        stroke={color}
        strokeWidth={1.33333}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
