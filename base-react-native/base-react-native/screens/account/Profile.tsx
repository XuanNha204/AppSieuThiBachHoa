import { Colors, Sizes } from "@/utils";
import { REQUEST_API, TProfileResponse } from "@/utils/api/request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAccount } from "./modules/useAccount";

export function Profile() {
  const { data: account } = useAccount();
  const queryClient = useQueryClient();

  const storageSuffix = useMemo(
    () => account?.email || "default",
    [account?.email]
  );

  const nameKey = `profileName_${storageSuffix}`;
  const phoneKey = `profilePhone_${storageSuffix}`;
  const avatarKey = `profileAvatar_${storageSuffix}`;
  const [name, setName] = useState(account?.name ?? "");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [localAvatar, setLocalAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setName(account?.name ?? "");
  }, [account?.name]);

  useEffect(() => {
    (async () => {
      try {
        const [savedName, savedPhone, savedAvatar] = await Promise.all([
          AsyncStorage.getItem(nameKey),
          AsyncStorage.getItem(phoneKey),
          AsyncStorage.getItem(avatarKey),
        ]);

        if (savedName) setName(savedName);
        else setName(account?.name || "");

        if (savedPhone) setPhone(savedPhone);

        if (savedAvatar) {
          if (savedAvatar.startsWith("http")) {
            setAvatarUrl(savedAvatar);
            setLocalAvatar(null);
          } else {
            setLocalAvatar(savedAvatar);
            setAvatarUrl("");
          }
        } else {
          setAvatarUrl("");
          setLocalAvatar(null);
        }
      } catch (error) {
        console.log("load profile error ~ ", error);
      }
    })();
  }, [nameKey, phoneKey, avatarKey, account?.name]);

  const initials =
    name
      ?.trim()
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0].toUpperCase())
      .join("")
      .slice(0, 2) || "N";

  const avatarSize = Sizes.wpx(90);

  const handlePickImage = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Thông báo",
          "Ứng dụng chưa được cấp quyền truy cập ảnh."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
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

    try {
      setLoading(true);

      const finalAvatar = localAvatar || avatarUrl || "";

      await REQUEST_API.updateProfile({
        name: name.trim(),
        phone: phone.trim() || "",
        avatar: finalAvatar || "",
      });

      // 2. Lưu name, phone, avatar local cho user này
      await AsyncStorage.setItem(nameKey, name.trim());
      await AsyncStorage.setItem(phoneKey, phone.trim());
      if (finalAvatar) {
        await AsyncStorage.setItem(avatarKey, finalAvatar);
      } else {
        await AsyncStorage.removeItem(avatarKey);
      }

      queryClient.setQueryData<TProfileResponse | undefined>(
        ["account"],
        (old) =>
          old
            ? {
                ...old,
                data: {
                  ...old.data,
                  name: name.trim(),
                  phone: phone.trim(),
                  avatar: finalAvatar || old.data.avatar,
                },
              }
            : old
      );

      await queryClient.invalidateQueries({ queryKey: ["account"] });

      Alert.alert("Thành công", "Cập nhật thông tin thành công.", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.log("update profile error ~ ", error);
      Alert.alert("Lỗi", "Không lưu được thông tin, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.Background }}>
      <View style={{ flex: 1, padding: Sizes.md }}>
        {/* Avatar */}
        <View
          style={{
            alignItems: "center",
            marginBottom: Sizes.xl,
          }}
        >
          <TouchableOpacity onPress={handlePickImage} activeOpacity={0.7}>
            <View
              style={{
                width: avatarSize,
                height: avatarSize,
                borderRadius: avatarSize / 2,
                backgroundColor: Colors.Primary,
                justifyContent: "center",
                alignItems: "center",
                overflow: "hidden",
                marginBottom: Sizes.sm,
              }}
            >
              {localAvatar ? (
                <Image
                  source={{ uri: localAvatar }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
              ) : avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
              ) : (
                <Text
                  style={{
                    color: Colors.Background,
                    fontSize: Sizes.wpx(30),
                    fontWeight: "700",
                  }}
                >
                  {initials}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          <Text style={{ color: "#666" }}>
            Nhấn vào ảnh để chọn ảnh đại diện từ máy
          </Text>
        </View>

        {/* Form */}
        <LabeledInput
          label="Tên hiển thị"
          value={name}
          onChangeText={setName}
          placeholder="Nhập tên hiển thị"
        />
        <LabeledInput
          label="Số điện thoại"
          value={phone}
          onChangeText={setPhone}
          placeholder="Ví dụ: 082999xxx"
          keyboardType="phone-pad"
        />
        <LabeledInput
          label="Link ảnh đại diện (URL)"
          value={avatarUrl}
          onChangeText={(t: string) => {
            setAvatarUrl(t);
            if (t) setLocalAvatar(null);
          }}
          placeholder="https://..."
        />

        <TouchableOpacity
          onPress={handleSave}
          disabled={loading}
          style={{
            marginTop: Sizes.xl,
            backgroundColor: Colors.Primary,
            paddingVertical: Sizes.sm,
            borderRadius: Sizes.xs,
            alignItems: "center",
            opacity: loading ? 0.7 : 1,
          }}
        >
          <Text
            style={{
              color: Colors.Background,
              fontWeight: "600",
              fontSize: Sizes.wpx(16),
            }}
          >
            {loading ? "Đang lưu..." : "Lưu thông tin"}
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
