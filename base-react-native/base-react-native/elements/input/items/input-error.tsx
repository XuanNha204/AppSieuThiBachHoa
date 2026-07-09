import { Colors } from "@/utils";
import { StyleProp, Text, TextStyle } from "react-native";

type Props = { message?: string; style?: StyleProp<TextStyle> };

export function InputError({ style, message }: Props) {
  if (!message) return null;
  return <Text style={[{ color: Colors.Warning }, style]}>{message}</Text>;
}
