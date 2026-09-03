import { Pressable, TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { BASE_URL_BE, Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { Icon } from "@/elements";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  StyleSheet,
  TextInputProps,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function ChangePassword() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleSave = async () => {
    if (!oldPassword || !newPassword || !confirm) {
      Alert.alert("Lỗi", "Vui lòng nhập đầy đủ thông tin.");
      return;
    }
    if (newPassword !== confirm) {
      Alert.alert("Lỗi", "Mật khẩu mới và xác nhận không khớp.");
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert("Lỗi", "Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }

    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("accessToken");
      if (!token) {
        Alert.alert("Lỗi", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
        router.replace("/login");
        return;
      }
      const res = await fetch(`${BASE_URL_BE}/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = typeof data?.message === "string"
          ? data.message
          : Array.isArray(data?.message)
            ? data.message.join("\n")
            : "Đổi mật khẩu thất bại.";
        Alert.alert("Lỗi", msg);
        return;
      }
      Alert.alert("Thành công", "Đổi mật khẩu thành công", [
        { text: "OK", onPress: () => router.back() },
      ]);
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
    } catch (error) {
      console.log("change password error ~ ", error);
      Alert.alert("Lỗi", "Không thể đổi mật khẩu, vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>BẢO MẬT TÀI KHOẢN</Text>
        <Text style={styles.title}>Đổi mật khẩu</Text>
        <Text style={styles.subtitle}>Chọn mật khẩu từ 8 ký tự để bảo vệ tài khoản của bạn.</Text>
      </View>
      <View style={styles.card}>
        <LabeledInput
          label="Mật khẩu hiện tại"
          value={oldPassword}
          onChangeText={setOldPassword}
          passwordVisible={showOldPassword}
          onToggleVisibility={() => setShowOldPassword((visible) => !visible)}
          textContentType="password"
        />
        <LabeledInput
          label="Mật khẩu mới"
          value={newPassword}
          onChangeText={setNewPassword}
          passwordVisible={showNewPassword}
          onToggleVisibility={() => setShowNewPassword((visible) => !visible)}
          textContentType="newPassword"
        />
        <LabeledInput
          label="Xác nhận mật khẩu mới"
          value={confirm}
          onChangeText={setConfirm}
          passwordVisible={showConfirmPassword}
          onToggleVisibility={() => setShowConfirmPassword((visible) => !visible)}
          textContentType="newPassword"
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Đổi mật khẩu"
          activeOpacity={0.86}
          onPress={handleSave}
          disabled={loading}
          style={[styles.button, loading && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>{loading ? "Đang xử lý..." : "Đổi mật khẩu"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

type LabeledInputProps = TextInputProps & {
  label: string;
  passwordVisible: boolean;
  onToggleVisibility: () => void;
};

function LabeledInput({
  label,
  passwordVisible,
  onToggleVisibility,
  ...inputProps
}: LabeledInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputContainer}>
        <TextInput
          {...inputProps}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!passwordVisible}
          style={styles.input}
          placeholderTextColor={Colors.TextMuted}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={passwordVisible ? `Ẩn ${label.toLowerCase()}` : `Hiện ${label.toLowerCase()}`}
          accessibilityState={{ expanded: passwordVisible }}
          hitSlop={4}
          onPress={onToggleVisibility}
          style={({ pressed }) => [styles.eyeButton, pressed && styles.eyeButtonPressed]}
        >
          <Icon
            type="feather"
            name={passwordVisible ? "eye" : "eye-off"}
            size={Sizes.md}
            color={Colors.TextMuted}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.Background, padding: Sizes.md },
  intro: { paddingHorizontal: Sizes.xs, paddingVertical: Sizes.lg },
  eyebrow: { color: Colors.Secondary, fontFamily: Typography.bold, fontSize: 12, letterSpacing: 1.4 },
  title: { color: Colors.Text, fontFamily: Typography.display, fontSize: 32, marginTop: 6 },
  subtitle: { color: Colors.TextMuted, fontFamily: Typography.body, fontSize: 15, lineHeight: 22, marginTop: 8 },
  card: { backgroundColor: Colors.Surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.Border, padding: Sizes.md, ...Shadows.card },
  field: { marginBottom: Sizes.md },
  label: { color: Colors.Text, fontFamily: Typography.semibold, fontSize: 14, marginBottom: 8 },
  inputContainer: { minHeight: 52, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: Colors.Border, borderRadius: Radius.md, backgroundColor: Colors.Surface, paddingLeft: 16, paddingRight: 4 },
  input: { minHeight: 52, flex: 1, color: Colors.Text, fontFamily: Typography.body, fontSize: 16, paddingRight: 8 },
  eyeButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: Radius.sm },
  eyeButtonPressed: { opacity: 0.55, backgroundColor: Colors.Background },
  button: { minHeight: 52, marginTop: Sizes.sm, backgroundColor: Colors.Primary, borderRadius: Radius.md, alignItems: "center", justifyContent: "center", ...Shadows.soft },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: Colors.OnPrimary, fontFamily: Typography.semibold, fontSize: 16 },
});
