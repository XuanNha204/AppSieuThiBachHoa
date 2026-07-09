import * as React from "react";
import Svg, { Path } from "react-native-svg";
import { IconProps } from "../icon.type";

export function CircleStack({ size = 20, color = "#000" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 8c4.97 0 9-1.343 9-3s-4.03-3-9-3-9 1.343-9 3 4.03 3 9 3z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3 5v14c0 .796.948 1.559 2.636 2.121C7.324 21.684 9.613 22 12 22s4.676-.316 6.364-.879C20.052 20.56 21 19.796 21 19V5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3 12c0 .796.948 1.559 2.636 2.121C7.324 14.684 9.613 15 12 15s4.676-.316 6.364-.879C20.052 13.56 21 12.796 21 12"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
