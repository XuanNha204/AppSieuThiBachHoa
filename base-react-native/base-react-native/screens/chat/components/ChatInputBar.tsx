import { Icon } from "@/elements";
import { Colors, Sizes } from "@/utils";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import {
  ActivityIndicator,
  NativeModules,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const hasVoiceModule = !!(NativeModules as any).RCTVoice;

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onImagePicked?: (uri: string) => void;
  loading: boolean;
};

export function ChatInputBar({ value, onChangeText, onSend, onImagePicked, loading }: Props) {
  const [recording, setRecording] = useState(false);

  const handleMicPress = async () => {
    if (!hasVoiceModule) return;
    try {
      const Voice = require("@react-native-voice/voice").default;
      if (recording) {
        await Voice.stop();
        setRecording(false);
      } else {
        Voice.onSpeechResults = (event: any) => {
          const text = event.value?.[0] ?? "";
          if (text) onChangeText(text);
          setRecording(false);
        };
        Voice.onSpeechError = () => setRecording(false);
        Voice.onSpeechEnd = () => setRecording(false);
        setRecording(true);
        await Voice.start("vi-VN");
      }
    } catch (e) {
      console.log("Voice error:", e);
      setRecording(false);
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
        style={styles.iconBtn}
        onPress={handleCameraPress}
        disabled={loading}
        activeOpacity={0.7}
      >
        <Icon type="feather" name="camera" size={20} color={loading ? "#CCC" : "#666"} />
      </TouchableOpacity>

      {/* Mic button */}
      {hasVoiceModule && (
        <TouchableOpacity
          style={[styles.iconBtn, recording && styles.iconBtnActive]}
          onPress={handleMicPress}
          disabled={loading}
          activeOpacity={0.7}
        >
          <Icon
            type="feather"
            name="mic"
            size={20}
            color={recording ? "#fff" : loading ? "#CCC" : "#666"}
          />
        </TouchableOpacity>
      )}

      {/* Text Input */}
      <View style={styles.inputWrapper}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="Hỏi gì đó nào..."
          placeholderTextColor="#999"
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
        style={[
          styles.sendBtn,
          (!value.trim() || loading) && styles.sendBtnDisabled,
        ]}
        onPress={handleSend}
        disabled={!value.trim() || loading}
        activeOpacity={0.7}
      >
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Icon type="ion" name="send" size={18} color="#fff" />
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
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
    gap: 6,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
  },
  iconBtnActive: {
    backgroundColor: Colors.Primary,
  },
  inputWrapper: {
    flex: 1,
    backgroundColor: "#F5F5F5",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    maxHeight: 100,
  },
  input: {
    fontSize: 14,
    color: "#212121",
    minHeight: 26,
    paddingVertical: 0,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.Primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: Colors.Primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  sendBtnDisabled: {
    backgroundColor: "#CCC",
    shadowOpacity: 0,
    elevation: 0,
  },
});
