// screens/account/ChangePassword.tsx
import { BASE_URL_BE, Colors, Sizes } from "@/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function ChangePassword() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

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
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          oldPassword,
          newPassword,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const msg =
          typeof data?.message === "string"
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
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.Background }}>
      <View style={{ flex: 1, padding: Sizes.md }}>
        <LabeledInput
          label="Mật khẩu hiện tại"
          value={oldPassword}
          onChangeText={setOldPassword}
          secureTextEntry
        />
        <LabeledInput
          label="Mật khẩu mới"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
        <LabeledInput
          label="Xác nhận mật khẩu mới"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
        />

        <TouchableOpacity
          onPress={handleSave}
          disabled={loading}
          style={{
            marginTop: Sizes.xl,
            backgroundColor: loading ? "#ccc" : Colors.Primary,
            paddingVertical: Sizes.sm,
            borderRadius: Sizes.xs,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: Colors.Background,
              fontWeight: "600",
              fontSize: Sizes.wpx(16),
            }}
          >
            {loading ? "Đang xử lý..." : "Đổi mật khẩu"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function LabeledInput(props: any) {
  const { label, ...inputProps } = props;
  return (
    <View style={{ marginBottom: Sizes.md }}>
      <Text
        style={{
          marginBottom: Sizes.xs,
          fontSize: Sizes.wpx(14),
          fontWeight: "500",
        }}
      >
        {label}
      </Text>
      <TextInput
        {...inputProps}
        style={{
          borderWidth: 1,
          borderColor: "#ddd",
          borderRadius: Sizes.xs,
          paddingHorizontal: Sizes.sm,
          paddingVertical: Sizes.xs,
          backgroundColor: "#fff",
        }}
      />
    </View>
  );
}
