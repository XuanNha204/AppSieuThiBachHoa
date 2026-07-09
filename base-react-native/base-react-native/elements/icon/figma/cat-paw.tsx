import * as React from "react";
import Svg, { Path } from "react-native-svg";
import { IconProps } from "../icon.type";

export function CatPaw({ size = 20, color = "#000" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 6a2 2 0 100-4 2 2 0 000 4zM18 10a2 2 0 100-4 2 2 0 000 4zM20 18a2 2 0 100-4 2 2 0 000 4zM9 10a5 5 0 015 5v3.5a3.5 3.5 0 01-6.84 1.045c-.426-1.377-1.326-2.278-2.7-2.705A3.5 3.5 0 015.5 10H9z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
