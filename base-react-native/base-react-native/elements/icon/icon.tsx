import AntDesign from "@expo/vector-icons/AntDesign";
import Entypo from "@expo/vector-icons/Entypo";
import EvilIcons from "@expo/vector-icons/EvilIcons";
import Feather from "@expo/vector-icons/Feather";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import React from "react";
import { StyleProp, TextStyle } from "react-native";
import { Figma } from "./figma";
import { IconNameMap, IconProps, IconTypeName } from "./icon.type";

const ICON_TYPE = {
  material: MaterialIcons,
  ant: AntDesign,
  entypo: Entypo,
  evil: EvilIcons,
  feather: Feather,
  fa: FontAwesome,
  ion: Ionicons,
  figma: Figma,
} as const;

export function Icon<T extends IconTypeName = "material">({
  type = "material" as T,
  name,
  size = 24,
  color = "black",
  style,
}: IconProps<T> & { style?: StyleProp<TextStyle> }) {
  if (type === "figma") {
    const FigmaComponent =
      ICON_TYPE.figma[name as keyof typeof ICON_TYPE.figma];
    if (!FigmaComponent) {
      console.warn(`❗ Figma icon "${String(name)}" not found.`);
      return null;
    }
    const Comp = FigmaComponent as React.ComponentType<any>;
    return <Comp size={size} color={color} style={style} />;
  }
  const IconComponent = ICON_TYPE[type] as unknown as React.ComponentType<{
    name: IconNameMap[T];
    size?: number;
    color?: string;
    style?: StyleProp<TextStyle>;
  }>;

  return <IconComponent name={name} size={size} color={color} style={style} />;
}
