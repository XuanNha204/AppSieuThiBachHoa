import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Alert } from "@/utils/localized-alert";
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as IntentLauncher from "expo-intent-launcher";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  NativeModules,
  Platform,
  StyleSheet,
  View,
} from "react-native";

const hasVoiceModule = !!(NativeModules as any).RCTVoice;
const SPEECH_RESULTS_KEY = "android.speech.extra.RESULTS";

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onImagePicked?: (uri: string) => void;
  loading: boolean;
};

export function ChatInputBar({ value, onChangeText, onSend, onImagePicked, loading }: Props) {
  const { i18n, t } = useTranslation();
  const [listening, setListening] = useState(false);
  const speechLocale = i18n.language === "en" ? "en-US" : "vi-VN";

  const applySpeechResult = (spokenText: string) => {
    const normalizedText = spokenText.trim();
    if (!normalizedText) return;
    onChangeText(value.trim() ? `${value.trim()} ${normalizedText}` : normalizedText);
  };

  const startAndroidSpeechRecognition = async () => {
    const result = await IntentLauncher.startActivityAsync(
      "android.speech.action.RECOGNIZE_SPEECH",
      {
        extra: {
          "android.speech.extra.LANGUAGE_MODEL": "free_form",
          "android.speech.extra.LANGUAGE": speechLocale,
          "android.speech.extra.LANGUAGE_PREFERENCE": speechLocale,
          "android.speech.extra.PROMPT": t("Hãy nói nội dung bạn muốn hỏi"),
          "android.speech.extra.MAX_RESULTS": 3,
        },
      }
    );

    if (result.resultCode !== IntentLauncher.ResultCode.Success) return;

    const extras = (result.extra ?? {}) as Record<string, unknown>;
    const rawResults = extras[SPEECH_RESULTS_KEY];
    const spokenText = Array.isArray(rawResults)
      ? String(rawResults[0] ?? "")
      : typeof rawResults === "string"
        ? rawResults
        : "";

    if (!spokenText) {
      Alert.alert("Chưa nhận được giọng nói", "Bạn hãy thử nói lại gần micro hơn.");
      return;
    }

    applySpeechResult(spokenText);
  };

  const startNativeSpeechRecognition = async () => {
    const Voice = require("@react-native-voice/voice").default;
    Voice.onSpeechResults = (event: any) => {
      applySpeechResult(event.value?.[0] ?? "");
      setListening(false);
    };
    Voice.onSpeechError = (event: any) => {
      console.log("Voice recognition error:", event);
      setListening(false);
      Alert.alert("Không nhận diện được", "Vui lòng kiểm tra quyền micro và thử lại.");
    };
    Voice.onSpeechEnd = () => setListening(false);
    await Voice.start(speechLocale);
  };

  const handleMicPress = async () => {
    if (loading || listening) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setListening(true);

      if (Platform.OS === "android") {
        await startAndroidSpeechRecognition();
      } else if (hasVoiceModule) {
        await startNativeSpeechRecognition();
      } else {
        Alert.alert(
          "Chưa hỗ trợ trên Expo Go iOS",
          "Tính năng nhập giọng nói trên iPhone cần chạy bằng development build."
        );
      }
    } catch (e) {
      console.log("Voice error:", e);
      Alert.alert(
        "Không thể mở nhận diện giọng nói",
        "Hãy kiểm tra ứng dụng nhận diện giọng nói của thiết bị và thử lại."
      );
    } finally {
      if (Platform.OS === "android" || !hasVoiceModule) setListening(false);
    }
  };

  const handleCameraPress = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
        allowsEditing: true,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        onImagePicked?.(result.assets[0].uri);
      }
    } catch (e) {
      console.log("Image picker error:", e);
    }
  };

  const handleSend = () => {
    if (!value.trim() || loading) return;
    onSend();
  };

  return (
    <View style={styles.container}>
      {/* Camera button */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Chọn ảnh"
        style={styles.iconBtn}
        onPress={handleCameraPress}
        disabled={loading}
        activeOpacity={0.7}
      >
        <Icon type="feather" name="camera" size={20} color={loading ? "#CCC" : "#666"} />
      </TouchableOpacity>

      {/* Voice-to-text button */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={listening ? "Đang nhận diện giọng nói" : "Nhập bằng giọng nói"}
        accessibilityState={{ disabled: loading || listening, busy: listening }}
        style={[styles.iconBtn, listening && styles.iconBtnActive]}
        onPress={handleMicPress}
        disabled={loading || listening}
        activeOpacity={0.7}
      >
        {listening ? (
          <ActivityIndicator size="small" color={Colors.OnPrimary} />
        ) : (
          <Icon
            type="feather"
            name="mic"
            size={20}
            color={loading ? Colors.TextMuted : Colors.Primary}
          />
        )}
      </TouchableOpacity>

      {/* Text Input */}
      <View style={styles.inputWrapper}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={listening ? "Đang nghe tiếng Việt..." : "Hỏi gì đó nào..."}
          placeholderTextColor={Colors.TextMuted}
          style={styles.input}
          multiline
          maxLength={500}
          editable={!loading}
          returnKeyType="send"
          blurOnSubmit={false}
          onSubmitEditing={handleSend}
        />
      </View>

      {/* Send button */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Gửi tin nhắn"
        style={[
          styles.sendBtn,
          (!value.trim() || loading) && styles.sendBtnDisabled,
        ]}
        onPress={handleSend}
        disabled={!value.trim() || loading}
        activeOpacity={0.7}
      >
        {loading ? (
          <ActivityIndicator color={Colors.OnPrimary} size="small" />
        ) : (
          <Icon type="ion" name="send" size={18} color={Colors.OnPrimary} />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: Colors.Surface,
    borderTopWidth: 1,
    borderTopColor: Colors.Border,
    gap: 6,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.SurfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  iconBtnActive: {
    backgroundColor: Colors.Secondary,
  },
  inputWrapper: {
    flex: 1,
    backgroundColor: Colors.SurfaceMuted,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 6,
    maxHeight: 100,
  },
  input: {
    fontSize: 16,
    fontFamily: Typography.body,
    color: Colors.Text,
    minHeight: 26,
    paddingVertical: 0,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.Primary,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.soft,
  },
  sendBtnDisabled: {
    backgroundColor: Colors.Border,
    shadowOpacity: 0,
    elevation: 0,
  },
});
