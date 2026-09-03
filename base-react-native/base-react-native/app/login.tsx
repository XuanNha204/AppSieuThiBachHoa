import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Icon, Input } from "@/elements";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Sizes, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { translateApiError } from "@/i18n";
import { Alert } from "@/utils/localized-alert";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormProvider, useForm } from "react-hook-form";
import { StyleSheet } from "react-native";

export type TLoginForm = { email: string; password: string };

export default function Login() {
  const { t } = useTranslation();
  const form = useForm<TLoginForm>({
    defaultValues: { email: "", password: "" },
    mode: "all",
  });

  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (data: TLoginForm) => {
    try {
      setSubmitting(true);
      const response = await REQUEST_API.login(data);
      if (response?.success && response?.data?.accessToken) {
        await AsyncStorage.setItem("accessToken", response.data.accessToken);
        router.replace("/(tabs)");
      } else {
        Alert.alert("Lỗi", "Đăng nhập thất bại. Vui lòng thử lại.");
      }
    } catch (error: any) {
      const msg =
        translateApiError(error?.response?.data?.message) ||
        t("Đăng nhập không thành công. Vui lòng kiểm tra lại Email / Mật khẩu.");
      Alert.alert("Lỗi đăng nhập", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormProvider {...form}>
      <AuthScaffold
        eyebrow="Chào mừng trở lại"
        title="Chạm vào nhịp sống xanh"
        description="Đăng nhập để tiếp tục hành trình mua sắm tươi lành cho gia đình bạn."
      >
              <Input
                name="email"
                rules={{
                  required: {
                    value: true,
                    message: "validation.required",
                  },
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "validation.email",
                  },
                }}
                label="Email"
                placeholder="ban@example.com"
                textInputProps={{ keyboardType: "email-address", autoCapitalize: "none" }}
              />

              <Input
                name="password"
                rules={{
                  required: {
                    value: true,
                    message: "validation.required",
                  },
                  minLength: { value: 8, message: "validation.password8" },
                }}
                label="Mật khẩu"
                placeholder="Mật khẩu"
                textInputProps={{ secureTextEntry: !showPass }}
                renderIconRight={() => {
                  return (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={t(showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu")}
                      onPress={() => setShowPass(!showPass)}
                      style={styles.eyeButton}
                    >
                      <Icon
                        type="feather"
                        name={showPass ? "eye" : "eye-off"}
                        size={Sizes.md}
                        color={Colors.TextMuted}
                      />
                    </TouchableOpacity>
                  );
                }}
              />

              <PrimaryButton
                label="Đăng nhập"
                loading={submitting}
                onPress={form.handleSubmit(onSubmit)}
              />

              <SocialAuthButtons mode="login" />

              <Text style={styles.helperText}>
                Bạn chưa có tài khoản?{" "}
                <Link
                  href={"/register"}
                  style={styles.link}
                >
                  {t("Đăng ký")}
                </Link>
              </Text>

              <Link
                href={"/forgot-password"}
                style={[styles.link, styles.forgotLink]}
              >
                {t("Quên mật khẩu")}
              </Link>
      </AuthScaffold>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  eyeButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  helperText: { textAlign: "center", color: Colors.TextMuted, fontFamily: Typography.body, fontSize: 14 },
  link: { color: Colors.Primary, fontFamily: Typography.semibold, textDecorationLine: "underline" },
  forgotLink: { alignSelf: "flex-end", paddingVertical: 10 },
});
