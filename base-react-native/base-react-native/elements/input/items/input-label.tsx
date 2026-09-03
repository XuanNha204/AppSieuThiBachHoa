import { Text } from "@/components/ui/LocalizedText";
import { Colors, Sizes, Typography } from "@/utils";
import { StyleProp, TextStyle } from "react-native";

type Props = { label?: string; required?: boolean, style?: StyleProp<TextStyle> };
export function InputLabel(props: Props) {
  const { label, required ,style} = props;
  if (!label) return null;

  return (
    <Text style={[{ paddingBottom: Sizes["2xs"], color: Colors.Text, fontFamily: Typography.semibold, fontSize: 13 }, style]}>
      {label}
      {!!required && <Text style={{ color: Colors.Warning }}>*</Text>}
    </Text>
  );
}
