import { Pressable } from "@/components/ui/LocalizedPressables";
import { Icon } from "@/elements";
import { translateApiError } from "@/i18n";
import { Colors, Radius, Sizes, Typography } from "@/utils";
import { REQUEST_API, TSocialAuthRequest } from "@/utils/api/request";
import { Alert } from "@/utils/localized-alert";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  makeRedirectUri,
  ResponseType,
  useAuthRequest,
} from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui/LocalizedText";
import { useFormContext } from "react-hook-form";

WebBrowser.maybeCompleteAuthSession();

type Props = {
  mode: TSocialAuthRequest["mode"];
};

const missingClientId = "oauth-client-id-not-configured";
const facebookDiscovery = {
  authorizationEndpoint: "https://www.facebook.com/v26.0/dialog/oauth",
};

export function SocialAuthButtons({ mode }: Props) {
  const { i18n, t } = useTranslation();
  const form = useFormContext<Record<string, string>>();
  const [loadingProvider, setLoadingProvider] = useState<
    TSocialAuthRequest["provider"] | null
  >(null);
  const handledTokens = useRef(new Set<string>());

  const googleIds = {
    android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    web: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  };
  const facebookAppId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
  const googleConfigured = Boolean(
    Platform.select({
      android: googleIds.android,
      ios: googleIds.ios,
      default: googleIds.web,
    })
  );
  const facebookConfigured = Boolean(facebookAppId);

  const [googleRequest, googleResponse, promptGoogle] =
    Google.useIdTokenAuthRequest({
      androidClientId: googleIds.android || missingClientId,
      iosClientId: googleIds.ios || missingClientId,
      webClientId: googleIds.web || missingClientId,
      scopes: ["openid", "profile", "email"],
      selectAccount: true,
      language: i18n.language,
    });

  const facebookRedirectUri = makeRedirectUri({
    scheme: "basereactnative",
    path: "oauth/facebook",
  });
  const [facebookRequest, facebookResponse, promptFacebook] = useAuthRequest(
    {
      clientId: facebookAppId || missingClientId,
      scopes: ["public_profile", "email"],
      redirectUri: facebookRedirectUri,
      responseType: ResponseType.Token,
      usePKCE: false,
      extraParams: {
        display: "popup",
        locale: i18n.language === "en" ? "en_US" : "vi_VN",
      },
    },
    facebookDiscovery
  );

  const finishSocialAuth = React.useCallback(
    async (provider: TSocialAuthRequest["provider"], token: string) => {
      if (!token || handledTokens.current.has(token)) return;
      handledTokens.current.add(token);
      setLoadingProvider(provider);

      try {
        const phone = mode === "register" ? form.getValues("phone") : undefined;
        const response = await REQUEST_API.socialAuth({
          provider,
          mode,
          token,
          phone,
        });
        if (!response?.success || !response.data?.accessToken) {
          throw new Error("auth.social.failed");
        }

        await AsyncStorage.setItem("accessToken", response.data.accessToken);
        router.replace("/(tabs)");
      } catch (error: any) {
        handledTokens.current.delete(token);
        const apiMessage = error?.response?.data?.message || error?.message;
        Alert.alert("Lỗi", translateApiError(apiMessage) || t("auth.social.failed"));
      } finally {
        setLoadingProvider(null);
      }
    },
    [form, mode, t]
  );

  useEffect(() => {
    if (googleResponse?.type !== "success") return;
    const token =
      googleResponse.authentication?.idToken || googleResponse.params.id_token;
    if (token) void finishSocialAuth("google", token);
  }, [finishSocialAuth, googleResponse]);

  useEffect(() => {
    if (facebookResponse?.type !== "success") return;
    const token =
      facebookResponse.authentication?.accessToken ||
      facebookResponse.params.access_token;
    if (token) void finishSocialAuth("facebook", token);
  }, [facebookResponse, finishSocialAuth]);

  const canStartSocialAuth = async () => {
    if (mode !== "register") return true;
    return form.trigger("phone", { shouldFocus: true });
  };

  const handleGooglePress = async () => {
    if (!googleConfigured) {
      Alert.alert("Thông báo", t("auth.social.notConfigured"));
      return;
    }
    if (!(await canStartSocialAuth())) return;
    await promptGoogle();
  };

  const handleFacebookPress = async () => {
    if (!facebookConfigured) {
      Alert.alert("Thông báo", t("auth.social.notConfigured"));
      return;
    }
    if (!(await canStartSocialAuth())) return;
    await promptFacebook();
  };

  const busy = loadingProvider !== null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.dividerRow}>
        <View style={styles.divider} />
        <Text style={styles.dividerText}>auth.social.or</Text>
        <View style={styles.divider} />
      </View>

      {mode === "register" ? (
        <Text style={styles.registrationHint}>auth.social.phoneRequired</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("auth.social.google")}
        disabled={busy || !googleRequest}
        onPress={handleGooglePress}
        style={({ pressed }) => [
          styles.socialButton,
          pressed && styles.pressed,
          (busy || !googleRequest) && styles.disabled,
        ]}
      >
        {loadingProvider === "google" ? (
          <ActivityIndicator color={Colors.Text} />
        ) : (
          <Icon type="fa" name="google" size={Sizes.lg} color="#DB4437" />
        )}
        <Text style={styles.socialLabel}>auth.social.google</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("auth.social.facebook")}
        disabled={busy || !facebookRequest}
        onPress={handleFacebookPress}
        style={({ pressed }) => [
          styles.socialButton,
          pressed && styles.pressed,
          (busy || !facebookRequest) && styles.disabled,
        ]}
      >
        {loadingProvider === "facebook" ? (
          <ActivityIndicator color={Colors.Text} />
        ) : (
          <Icon type="fa" name="facebook" size={Sizes.xl} color="#1877F2" />
        )}
        <Text style={styles.socialLabel}>auth.social.facebook</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Sizes.sm,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Sizes.sm,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.Border,
  },
  dividerText: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.medium,
  },
  registrationHint: {
    color: Colors.TextMuted,
    fontSize: Sizes.wpx(12),
    fontFamily: Typography.body,
    lineHeight: Sizes.wpx(18),
    textAlign: "center",
  },
  socialButton: {
    minHeight: 52,
    paddingHorizontal: Sizes.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Sizes.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.Border,
    backgroundColor: Colors.Surface,
  },
  socialLabel: {
    color: Colors.Text,
    fontSize: Sizes.wpx(14),
    fontFamily: Typography.semibold,
  },
  pressed: {
    opacity: 0.74,
  },
  disabled: {
    opacity: 0.52,
  },
});
