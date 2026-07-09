import { Colors, Sizes } from "@/utils";
import { StyleProp, Text, TextStyle } from "react-native";

type Props = { label?: string; required?: boolean, style?: StyleProp<TextStyle> };
export function InputLabel(props: Props) {
  const { label, required ,style} = props;
  if (!label) return null;

  return (
    <Text style={[{paddingBottom: Sizes["2xs"]}, style]}>
      {label}
      {!!required && <Text style={{ color: Colors.Warning }}>*</Text>}
    </Text>
  );
}
