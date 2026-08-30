// screens/account/Account.tsx
import { Icon } from "@/elements";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAccount } from "./modules/useAccount";

export function Account() {
  const { data: account } = useAccount();

  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [avatar, setAvatar] = useState<string | null>(null);

  // suffix cho từng user
  const storageSuffix = useMemo(
    () => account?.email || "default",
    [account?.email]
  );

  const nameKey = `profileName_${storageSuffix}`;
  const phoneKey = `profilePhone_${storageSuffix}`;
  const avatarKey = `profileAvatar_${storageSuffix}`;

  // luôn sync email & fallback name từ backend
  useEffect(() => {
    if (account) {
      setEmail(account.email ?? "");
      // nếu chưa có name trong AsyncStorage thì dùng name backend
      setName((prev) => prev || account.name || "");
    }
  }, [account]);

  // mỗi lần quay lại màn Account thì load name/phone/avatar đã lưu
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadProfile = async () => {
        try {
          const [savedName, savedPhone, savedAvatar] = await Promise.all([
            AsyncStorage.getItem(nameKey),
            AsyncStorage.getItem(phoneKey),
            AsyncStorage.getItem(avatarKey),
          ]);

          if (!isActive) return;

          setName(savedName || account?.name || "");
          setPhone(savedPhone || "");
          setAvatar(savedAvatar || null);
        } catch (error: any) {
          console.log("load profile on Account error ~ ", error);

          const msg = String(error?.message || error);

          // ❗ Fix crash: nếu value quá to (thường do avatar base64),
          // xóa key avatar để tránh AsyncStorage nổ nữa
          if (msg.includes("Row too big")) {
            try {
              await AsyncStorage.removeItem(avatarKey);
            } catch (e) {
              console.log("remove big avatar key error ~ ", e);
            }
            if (isActive) {
              setAvatar(null);
            }
          }
        }
      };

      loadProfile();

      return () => {
        isActive = false;
      };
    }, [nameKey, phoneKey, avatarKey, account?.name])
  );

  const initials =
    name
      ?.trim()
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0].toUpperCase())
      .join("")
      .slice(0, 2) || "N";

  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem("accessToken");
      router.replace("/login");
    } catch (e) {
      console.log(e);
    }
  };

  const handleSupportInfo = () => {
    Alert.alert(
      "Liên hệ hỗ trợ",
      "Số điện thoại: 0829 992 812\nEmail: support@xuannhaxanh.vn"
    );
  };

  const avatarSize = Sizes.wpx(70);

  const renderRow = (
    iconType: any,
    iconName: string,
    label: string,
    onPress?: () => void
  ) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: Sizes.sm,
        paddingHorizontal: Sizes.sm,
        minHeight: 52,
      }}
      activeOpacity={0.7}
    >
      <Icon
        type={iconType}
        name={iconName}
        size={Sizes.lg}
        color={Colors.Primary}
      />
      <Text
        style={{
          flex: 1,
          marginLeft: Sizes.sm,
          fontSize: Sizes.wpx(14),
          color: Colors.Text,
          fontFamily: Typography.medium,
        }}
      >
        {label}
      </Text>
      <Icon type="ion" name="chevron-forward" size={18} color={Colors.TextMuted} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.Background }}>
      <View style={{ flex: 1 }}>
        {/* HEADER */}
        <LinearGradient
          colors={["#10291F", "#174A35", "#356A4D"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: Sizes.md,
            backgroundColor: Colors.Primary,
            paddingHorizontal: Sizes.md,
            paddingTop: Sizes.sm,
            paddingBottom: Sizes.lg,
            borderBottomLeftRadius: Radius.xl,
            borderBottomRightRadius: Radius.xl,
          }}
        >
          <View
            style={{
              width: avatarSize,
              height: avatarSize,
              borderRadius: avatarSize / 2,
              backgroundColor: Colors.Surface,
              justifyContent: "center",
              alignItems: "center",
              overflow: "hidden",
            }}
          >
            {avatar ? (
              <Image
                source={{ uri: avatar }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
            ) : (
              <Text
                style={{
                  color: Colors.Primary,
                  fontSize: Sizes.wpx(26),
                  fontFamily: Typography.display,
                }}
              >
                {initials}
              </Text>
            )}
          </View>

          <View>
            <Text
              style={{
                color: Colors.Background,
                fontFamily: Typography.heading,
                fontSize: Sizes.wpx(18),
              }}
            >
              {name || "Khách hàng"}
            </Text>
            <Text
              style={{
                color: Colors.Background,
                marginTop: 2,
                fontSize: Sizes.wpx(13),
              }}
            >
              {email || "Chưa cập nhật email"}
            </Text>
            {phone ? (
              <Text
                style={{
                  color: Colors.Background,
                  marginTop: 2,
                  fontSize: Sizes.wpx(13),
                }}
              >
                {phone}
              </Text>
            ) : null}
          </View>
        </LinearGradient>

        {/* BODY */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 110 }}
          style={{
            paddingHorizontal: Sizes.sm,
            paddingTop: Sizes.md,
            flex: 1,
          }}
        >
          {/* Tài khoản */}
          <View
            style={{
              backgroundColor: Colors.Surface,
              borderRadius: Radius.lg,
              marginBottom: Sizes.md,
              ...Shadows.card,
              borderWidth: 1,
              borderColor: Colors.Border,
            }}
          >
            <Text
              style={{
                paddingHorizontal: Sizes.sm,
                paddingTop: Sizes.sm,
                paddingBottom: Sizes["2xs"],
                fontFamily: Typography.semibold,
                color: Colors.Secondary,
                letterSpacing: 0.8,
              }}
            >
              Tài khoản
            </Text>
            {renderRow("ion", "person", "Thông tin cá nhân", () =>
              router.push("/account-profile")
            )}
            {renderRow("entypo", "shopping-bag", "Đơn hàng của tôi", () =>
              router.push("/(tabs)/order")
            )}
            {renderRow("ion", "heart", "Yêu thích", () =>
              router.push("/favorites")
            )}
            {renderRow("ion", "location", "Địa chỉ giao hàng", () =>
              router.push("/account-address")
            )}
            {renderRow("ion", "lock-closed", "Đổi mật khẩu", () =>
              router.push("/account-change-password")
            )}
          </View>

          {/* Hỗ trợ */}
          <View
            style={{
              backgroundColor: Colors.Surface,
              borderRadius: Radius.lg,
              marginBottom: Sizes.md,
              ...Shadows.card,
              borderWidth: 1,
              borderColor: Colors.Border,
            }}
          >
            <Text
              style={{
                paddingHorizontal: Sizes.sm,
                paddingTop: Sizes.sm,
                paddingBottom: Sizes["2xs"],
                fontFamily: Typography.semibold,
                color: Colors.Secondary,
                letterSpacing: 0.8,
              }}
            >
              Hỗ trợ
            </Text>
            {renderRow("ion", "help-circle", "Trung tâm trợ giúp", () =>
              handleSupportInfo()
            )}
            {renderRow("ion", "call", "Liên hệ hỗ trợ", () =>
              handleSupportInfo()
            )}
          </View>

          {/* Đăng xuất */}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Đăng xuất"
            onPress={handleLogout}
            style={{
              marginTop: Sizes.sm,
              backgroundColor: Colors.Secondary,
              minHeight: 52,
              justifyContent: "center",
              borderRadius: Radius.md,
              alignItems: "center",
            }}
          >
            <Text
              style={{
                color: Colors.Background,
                fontFamily: Typography.semibold,
                fontSize: Sizes.wpx(16),
              }}
            >
              Đăng xuất
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
