import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { REQUEST_API, TProfileResponse } from "@/utils/api/request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAccount } from "./modules/useAccount";

export function Profile() {
  const { data: account } = useAccount();
  const queryClient = useQueryClient();
  const storageSuffix = useMemo(() => account?.email || "default", [account?.email]);
  const nameKey = `profileName_${storageSuffix}`;
  const phoneKey = `profilePhone_${storageSuffix}`;
  const avatarKey = `profileAvatar_${storageSuffix}`;
  const [name, setName] = useState(account?.name ?? "");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [localAvatar, setLocalAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => setName(account?.name ?? ""), [account?.name]);
  useEffect(() => {
    (async () => {
      try {
        const [savedName, savedPhone, savedAvatar] = await Promise.all([
          AsyncStorage.getItem(nameKey), AsyncStorage.getItem(phoneKey), AsyncStorage.getItem(avatarKey),
        ]);
        setName(savedName || account?.name || "");
        setPhone(savedPhone || account?.phone || "");
        const effectiveAvatar = savedAvatar || account?.avatar || "";
        if (effectiveAvatar.startsWith("http")) {
          setAvatarUrl(effectiveAvatar);
          setLocalAvatar(null);
        } else if (effectiveAvatar) {
          setLocalAvatar(effectiveAvatar);
          setAvatarUrl("");
        } else {
          setAvatarUrl("");
          setLocalAvatar(null);
        }
      } catch (error) {
        console.log("load profile error ~ ", error);
      }
    })();
  }, [
    nameKey,
    phoneKey,
    avatarKey,
    account?.avatar,
    account?.name,
    account?.phone,
  ]);

  const initials = name.trim().split(" ").filter(Boolean).map((word) => word[0].toUpperCase()).join("").slice(0, 2) || "N";

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Thông báo", "Ứng dụng chưa được cấp quyền truy cập ảnh.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.length) {
        setLocalAvatar(result.assets[0].uri);
        setAvatarUrl("");
      }
    } catch (error) {
      console.log(error);
      Alert.alert("Lỗi", "Không chọn được ảnh, vui lòng thử lại.");
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Thông báo", "Tên hiển thị không được để trống.");
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      Alert.alert("Thông báo", "Số điện thoại phải gồm đúng 10 chữ số.");
      return;
    }
    try {
      setLoading(true);
      const finalAvatar = localAvatar || avatarUrl || "";
      await REQUEST_API.updateProfile({ name: name.trim(), phone: phone.trim(), avatar: finalAvatar });
      await AsyncStorage.setItem(nameKey, name.trim());
      await AsyncStorage.setItem(phoneKey, phone.trim());
      if (finalAvatar) await AsyncStorage.setItem(avatarKey, finalAvatar);
      else await AsyncStorage.removeItem(avatarKey);
      queryClient.setQueryData<TProfileResponse | undefined>(["APP", "ACCOUNT"], (old) => old ? ({
        ...old,
        data: { ...old.data, name: name.trim(), phone: phone.trim(), avatar: finalAvatar || old.data.avatar },
      }) : old);
      await queryClient.invalidateQueries({ queryKey: ["APP", "ACCOUNT"] });
      Alert.alert("Thành công", "Cập nhật thông tin thành công.", [{ text: "OK", onPress: () => router.back() }]);
    } catch (error) {
      console.log("update profile error ~ ", error);
      Alert.alert("Lỗi", "Không lưu được thông tin, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>HỒ SƠ CỦA BẠN</Text>
          <Text style={styles.title}>Một góc xanh riêng</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Chọn ảnh đại diện" onPress={handlePickImage} activeOpacity={0.82} style={styles.avatarButton}>
            <View style={styles.avatar}>
              {localAvatar || avatarUrl ? (
                <Image source={{ uri: localAvatar || avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
              ) : (
                <Text style={styles.initials}>{initials}</Text>
              )}
            </View>
            <View style={styles.editBadge}><Text style={styles.editBadgeText}>Đổi ảnh</Text></View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Chạm vào ảnh để chọn ảnh đại diện từ thiết bị.</Text>
        </View>

        <View style={styles.card}>
          <LabeledInput label="Tên hiển thị" value={name} onChangeText={setName} placeholder="Nhập tên hiển thị" />
          <LabeledInput label="Số điện thoại" value={phone} onChangeText={setPhone} placeholder="Ví dụ: 082999xxxx" keyboardType="phone-pad" maxLength={10} />
          <LabeledInput label="Liên kết ảnh đại diện" value={avatarUrl} onChangeText={(text: string) => { setAvatarUrl(text); if (text) setLocalAvatar(null); }} placeholder="https://..." autoCapitalize="none" />
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Lưu thông tin hồ sơ" onPress={handleSave} disabled={loading} activeOpacity={0.86} style={[styles.saveButton, loading && styles.disabled]}>
            <Text style={styles.saveText}>{loading ? "Đang lưu..." : "Lưu thông tin"}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LabeledInput({ label, ...inputProps }: any) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput {...inputProps} style={styles.input} placeholderTextColor={Colors.TextMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.Background },
  content: { padding: Sizes.md, paddingBottom: 40 },
  hero: { alignItems: "center", paddingTop: Sizes.md, paddingBottom: Sizes.lg },
  eyebrow: { color: Colors.Secondary, fontFamily: Typography.bold, fontSize: 12, letterSpacing: 1.6 },
  title: { color: Colors.Text, fontFamily: Typography.display, fontSize: 31, marginTop: 4, marginBottom: Sizes.md },
  avatarButton: { alignItems: "center" },
  avatar: { width: 104, height: 104, borderRadius: 52, backgroundColor: Colors.Primary, borderWidth: 5, borderColor: Colors.Surface, justifyContent: "center", alignItems: "center", overflow: "hidden", ...Shadows.card },
  avatarImage: { width: "100%", height: "100%" },
  initials: { color: Colors.OnPrimary, fontFamily: Typography.display, fontSize: 32 },
  editBadge: { minHeight: 34, marginTop: -14, backgroundColor: Colors.Accent, borderRadius: Radius.pill, paddingHorizontal: 16, justifyContent: "center", borderWidth: 3, borderColor: Colors.Background },
  editBadgeText: { color: Colors.Text, fontFamily: Typography.semibold, fontSize: 12 },
  avatarHint: { color: Colors.TextMuted, fontFamily: Typography.body, fontSize: 13, marginTop: 8, textAlign: "center" },
  card: { backgroundColor: Colors.Surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.Border, padding: Sizes.md, ...Shadows.card },
  field: { marginBottom: Sizes.md },
  label: { color: Colors.Text, fontFamily: Typography.semibold, fontSize: 14, marginBottom: 8 },
  input: { minHeight: 52, borderWidth: 1, borderColor: Colors.Border, borderRadius: Radius.md, paddingHorizontal: 16, backgroundColor: Colors.Surface, color: Colors.Text, fontFamily: Typography.body, fontSize: 16 },
  saveButton: { minHeight: 52, marginTop: Sizes.sm, backgroundColor: Colors.Primary, borderRadius: Radius.md, alignItems: "center", justifyContent: "center", ...Shadows.soft },
  saveText: { color: Colors.OnPrimary, fontFamily: Typography.semibold, fontSize: 16 },
  disabled: { opacity: 0.55 },
});
