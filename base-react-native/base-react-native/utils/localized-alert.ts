import { translateText } from "@/i18n";
import {
  Alert as NativeAlert,
  AlertButton,
  AlertOptions,
} from "react-native";

export const Alert = {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions
  ) {
    NativeAlert.alert(
      translateText(title),
      message ? translateText(message) : undefined,
      buttons?.map((button) => ({
        ...button,
        text: button.text ? translateText(button.text) : button.text,
      })),
      options
    );
  },
};
