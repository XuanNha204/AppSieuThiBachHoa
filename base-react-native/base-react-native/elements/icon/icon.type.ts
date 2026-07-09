// iconTypes.ts

import AntDesign from "@expo/vector-icons/AntDesign";
import Entypo from "@expo/vector-icons/Entypo";
import EvilIcons from "@expo/vector-icons/EvilIcons";
import Feather from "@expo/vector-icons/Feather";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { StyleProp, TextStyle } from "react-native";
import { FigmaIconName } from "./figma";

export type IconTypeName =
  | "material"
  | "ant"
  | "entypo"
  | "evil"
  | "feather"
  | "fa"
  | "ion"
  | "figma";

// Tạo alias tên icon từ glyphMap mỗi bộ
export type MaterialIconName = keyof typeof MaterialIcons.glyphMap;
export type AntDesignIconName = keyof typeof AntDesign.glyphMap;
export type EntypoIconName = keyof typeof Entypo.glyphMap;
export type EvilIconsName = keyof typeof EvilIcons.glyphMap;
export type FeatherIconName = keyof typeof Feather.glyphMap;
export type FontAwesomeName = keyof typeof FontAwesome.glyphMap;
export type IoniconsName = keyof typeof Ionicons.glyphMap;

// Map từ bộ icon → kiểu tên icon của bộ đó
export interface IconNameMap {
  material: MaterialIconName;
  ant: AntDesignIconName;
  entypo: EntypoIconName;
  evil: EvilIconsName;
  feather: FeatherIconName;
  fa: FontAwesomeName;
  ion: IoniconsName;
  figma: FigmaIconName;
}

// Props cho component icon
export interface IconProps<T extends IconTypeName = "material"> {
  type?: T;
  name: IconNameMap[T];
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}
