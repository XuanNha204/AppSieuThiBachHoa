import { Text } from "@/components/ui/LocalizedText";
import { Colors, Typography } from "@/utils";
import { StyleProp, TextStyle } from "react-native";

type Props = { message?: string; style?: StyleProp<TextStyle> };

export function InputError({ style, message }: Props) {
  if (!message) return null;
  return <Text style={[{ color: Colors.Error, fontFamily: Typography.medium, fontSize: 12, marginTop: 4 }, style]}>{message}</Text>;
}
