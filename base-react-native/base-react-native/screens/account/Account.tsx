import { Pressable } from "@/components/ui/LocalizedPressables";
import { Icon } from "@/elements";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Text } from "@/components/ui/LocalizedText";
import { Alert } from "@/utils/localized-alert";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAccount } from "./modules/useAccount";

type TActionItem = {
  icon: string;
  label: string;
  onPress: () => void;
};

const formatDisplayName = (value?: string) => {
  const name = (value ?? "Khách hàng").trim();
  if (!name) return "Khách hàng";

  return name
    .split(/\s+/)
    .map((word) =>
      word.length > 0
        ? `${word.charAt(0).toLocaleUpperCase("vi-VN")}${word.slice(1)}`
        : word
    )
    .join(" ");
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

function QuickAction({ icon, label, onPress }: TActionItem) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      android_ripple={{ color: Colors.PrimarySoft }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickAction,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={styles.quickIcon}
        importantForAccessibility="no-hide-descendants"
      >
        <Icon
          type="material"
          name={icon as any}
          size={Sizes.xl}
          color={Colors.Primary}
        />
      </View>
      <Text style={styles.quickLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function SettingsCard({ items }: { items: TActionItem[] }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.settingsCard, Shadows.soft]}>
      {items.map((item, index) => (
        <Pressable
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={t(item.label)}
          android_ripple={{ color: Colors.PrimarySoft }}
          onPress={item.onPress}
          style={({ pressed }) => [
            styles.settingsRow,
            index > 0 && styles.settingsRowBorder,
            pressed && styles.pressed,
          ]}
        >
          <View
            style={styles.settingsIcon}
            importantForAccessibility="no-hide-descendants"
          >
            <Icon
              type="material"
              name={item.icon as any}
              size={Sizes.lg}
              color={Colors.Primary}
            />
          </View>
          <Text style={styles.settingsLabel}>{item.label}</Text>
          <View importantForAccessibility="no-hide-descendants">
            <Icon
              type="material"
              name="chevron-right"
              size={Sizes.xl}
              color={Colors.TextMuted}
            />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function Account() {
  const { t } = useTranslation();
  const { data: account } = useAccount();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);

  const storageSuffix = useMemo(
    () => account?.email || "default",
    [account?.email]
  );

  const nameKey = `profileName_${storageSuffix}`;
  const phoneKey = `profilePhone_${storageSuffix}`;
  const avatarKey = `profileAvatar_${storageSuffix}`;

  useEffect(() => {
    if (!account) return;

    setEmail(account.email ?? "");
    setName((currentName) => currentName || account.name || "");
  }, [account]);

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
          setPhone(savedPhone || account?.phone || "");
          setAvatar(savedAvatar || account?.avatar || null);
        } catch (error: any) {
          console.log("load profile on Account error ~ ", error);

          if (String(error?.message || error).includes("Row too big")) {
            try {
              await AsyncStorage.removeItem(avatarKey);
            } catch (removeError) {
              console.log("remove big avatar key error ~ ", removeError);
            }

            if (isActive) setAvatar(null);
          }
        }
      };

      void loadProfile();
      return () => {
        isActive = false;
      };
    }, [
      account?.avatar,
      account?.name,
      account?.phone,
      avatarKey,
      nameKey,
      phoneKey,
    ])
  );

  const displayName = formatDisplayName(name);
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .map((word) => word[0].toLocaleUpperCase("vi-VN"))
      .join("")
      .slice(0, 2) || "N";

  const performLogout = async () => {
    try {
      await AsyncStorage.removeItem("accessToken");
      router.replace("/login");
    } catch (error) {
      console.log("logout error ~ ", error);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Đăng xuất khỏi tài khoản?",
      "Bạn sẽ cần đăng nhập lại để tiếp tục mua sắm.",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Đăng xuất",
          style: "destructive",
          onPress: () => void performLogout(),
        },
      ]
    );
  };

  const handleSupportInfo = () => {
    Alert.alert(
      "Liên hệ hỗ trợ",
      "Số điện thoại: 0829 992 812\nEmail: support@xuannhaxanh.vn"
    );
  };

  const quickActions: TActionItem[] = [
    {
      icon: "receipt-long",
      label: "Đơn hàng",
      onPress: () => router.push("/(tabs)/order"),
    },
    {
      icon: "favorite-border",
      label: "Yêu thích",
      onPress: () => router.push("/favorites"),
    },
    {
      icon: "location-on",
      label: "Địa chỉ",
      onPress: () => router.push("/account-address"),
    },
  ];

  const accountItems: TActionItem[] = [
    {
      icon: "person-outline",
      label: "Thông tin cá nhân",
      onPress: () => router.push("/account-profile"),
    },
    {
      icon: "lock-outline",
      label: "Đổi mật khẩu",
      onPress: () => router.push("/account-change-password"),
    },
  ];

  const supportItems: TActionItem[] = [
    {
      icon: "help-outline",
      label: "Trung tâm trợ giúp",
      onPress: handleSupportInfo,
    },
    {
      icon: "support-agent",
      label: "Liên hệ hỗ trợ",
      onPress: handleSupportInfo,
    },
  ];

  return (
    <SafeAreaView
      style={styles.container}
      edges={["left", "right"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <LinearGradient
          colors={["#10291F", Colors.Primary, "#356A4D"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.profileCard, Shadows.card]}
        >
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              {avatar ? (
                <Image
                  source={{ uri: avatar }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.initials}>{initials}</Text>
              )}
            </View>

            <View style={styles.profileCopy}>
              <Text style={styles.profileName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {email || "Chưa cập nhật email"}
              </Text>
              {phone ? (
                <Text style={styles.profilePhone} numberOfLines={1}>
                  {phone}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.profileFooter}>
            <View style={styles.memberBadge}>
              <View importantForAccessibility="no-hide-descendants">
                <Icon
                  type="material"
                  name="verified"
                  size={Sizes.md}
                  color="#F5C66A"
                />
              </View>
              <Text style={styles.memberText}>Khách hàng thành viên</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Chỉnh sửa thông tin cá nhân")}
              onPress={() => router.push("/account-profile")}
              style={({ pressed }) => [
                styles.editButton,
                pressed && styles.editButtonPressed,
              ]}
            >
              <Icon
                type="material"
                name="edit"
                size={Sizes.md}
                color={Colors.Primary}
              />
              <Text style={styles.editButtonText}>Chỉnh sửa</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <SectionTitle>Truy cập nhanh</SectionTitle>
        <View style={[styles.quickCard, Shadows.soft]}>
          {quickActions.map((item) => (
            <QuickAction key={item.label} {...item} />
          ))}
        </View>

        <SectionTitle>Tài khoản và bảo mật</SectionTitle>
        <SettingsCard items={accountItems} />

        <SectionTitle>Ngôn ngữ</SectionTitle>
        <LanguageSwitcher />

        <SectionTitle>Hỗ trợ</SectionTitle>
        <SettingsCard items={supportItems} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Đăng xuất")}
          onPress={handleLogout}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.logoutButtonPressed,
          ]}
        >
          <Icon
            type="material"
            name="logout"
            size={Sizes.lg}
            color={Colors.Error}
          />
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </Pressable>

        <Text style={styles.footerText}>Xuân Nhà Xanh · Mua sắm an tâm</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  content: {
    paddingHorizontal: Sizes.md,
    paddingTop: Sizes.md,
    paddingBottom: Sizes.wpx(128),
  },
  profileCard: {
    padding: Sizes.md,
    borderRadius: Radius.lg,
    overflow: "hidden",
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: Sizes.wpx(72),
    height: Sizes.wpx(72),
    borderRadius: Sizes.wpx(36),
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: Colors.Surface,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.78)",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  initials: {
    color: Colors.Primary,
    fontSize: Sizes.wpx(26),
    fontFamily: Typography.display,
  },
  profileCopy: {
    flex: 1,
    marginLeft: Sizes.md,
  },
  profileName: {
    color: Colors.OnPrimary,
    fontSize: Sizes.wpx(21),
    lineHeight: Sizes.wpx(27),
    fontFamily: Typography.heading,
  },
  profileEmail: {
    marginTop: Sizes.wpx(2),
    color: "rgba(255,255,255,0.84)",
    fontSize: Sizes.wpx(13),
    fontFamily: Typography.body,
  },
  profilePhone: {
    marginTop: Sizes.wpx(2),
    color: "rgba(255,255,255,0.72)",
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.body,
  },
  profileFooter: {
    minHeight: 52,
    marginTop: Sizes.md,
    paddingTop: Sizes.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.2)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Sizes.sm,
  },
  memberBadge: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes["2xs"],
  },
  memberText: {
    color: "rgba(255,255,255,0.86)",
    fontSize: Sizes.wpx(11),
    fontFamily: Typography.medium,
  },
  editButton: {
    minHeight: 44,
    paddingHorizontal: Sizes.sm,
    borderRadius: Radius.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes["2xs"],
    backgroundColor: Colors.Surface,
  },
  editButtonPressed: {
    opacity: 0.76,
  },
  editButtonText: {
    color: Colors.Primary,
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.semibold,
  },
  sectionTitle: {
    marginTop: Sizes.xl,
    marginBottom: Sizes.xs,
    color: Colors.Text,
    fontSize: Sizes.wpx(15),
    lineHeight: Sizes.wpx(21),
    fontFamily: Typography.semibold,
  },
  quickCard: {
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    backgroundColor: Colors.Surface,
  },
  quickAction: {
    flex: 1,
    minHeight: Sizes.wpx(104),
    paddingHorizontal: Sizes.xs,
    paddingVertical: Sizes.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.PrimarySoft,
    marginBottom: Sizes.xs,
  },
  quickLabel: {
    minHeight: Sizes.wpx(32),
    color: Colors.Text,
    fontSize: Sizes.wpx(12),
    lineHeight: Sizes.wpx(16),
    textAlign: "center",
    fontFamily: Typography.semibold,
  },
  settingsCard: {
    overflow: "hidden",
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    backgroundColor: Colors.Surface,
  },
  settingsRow: {
    minHeight: 64,
    paddingHorizontal: Sizes.sm,
    flexDirection: "row",
    alignItems: "center",
  },
  settingsRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.Border,
  },
  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.SurfaceMuted,
    marginRight: Sizes.sm,
  },
  settingsLabel: {
    flex: 1,
    color: Colors.Text,
    fontSize: Sizes.wpx(14),
    fontFamily: Typography.medium,
  },
  pressed: {
    opacity: 0.72,
  },
  logoutButton: {
    minHeight: 52,
    marginTop: Sizes.xl,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.Error,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes.xs,
    backgroundColor: Colors.ErrorBg,
  },
  logoutButtonPressed: {
    opacity: 0.72,
  },
  logoutText: {
    color: Colors.Error,
    fontSize: Sizes.wpx(14),
    fontFamily: Typography.semibold,
  },
  footerText: {
    marginTop: Sizes.md,
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(11),
    textAlign: "center",
    fontFamily: Typography.medium,
  },
});
