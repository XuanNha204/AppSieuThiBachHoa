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
import { Link, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormProvider, useForm } from "react-hook-form";
import { StyleSheet } from "react-native";

export type TRegisterForm = {
  name: string;
  email: string;
  phone: string;
  password: string;
};

export default function Register() {
  const { t } = useTranslation();
  const form = useForm<TRegisterForm>({
    defaultValues: { name: "", email: "", phone: "", password: "" },
    mode: "all",
  });

  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (data: TRegisterForm) => {
    try {
      setSubmitting(true);
      const response = await REQUEST_API.register(data);

      if (response) {
        // ✅ ĐĂNG KÝ THÀNH CÔNG
        Alert.alert(
          "Đăng ký thành công",
          "Tài khoản của bạn đã tạo xong, hãy đăng nhập để tiếp tục.",
          [
            {
              text: "Đăng nhập ngay",
              onPress: () => router.replace("/login"),
            },
          ]
        );
      }
    } catch (error: any) {
      const msg =
        translateApiError(error?.response?.data?.message) ||
        t("Đăng ký không thành công. Vui lòng thử lại.");
      Alert.alert("Lỗi đăng ký", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormProvider {...form}>
      <AuthScaffold
        eyebrow="Bắt đầu hành trình"
        title="Một tài khoản, cả khu vườn"
        description="Tạo tài khoản để lưu món yêu thích, theo dõi đơn hàng và nhận gợi ý phù hợp."
      >
              <Input
                name="name"
                rules={{
                  required: {
                    value: true,
                    message: "validation.required",
                  },
                }}
                label="Tên đăng ký"
                placeholder="Tên của bạn"
                textInputProps={{ autoCapitalize: "words" }}
              />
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
                name="phone"
                rules={{
                  required: { value: true, message: "validation.required" },
                  pattern: { value: /^\d{10}$/, message: "validation.phone10" },
                }}
                label="Số điện thoại"
                placeholder="Ví dụ: 082999xxxx"
                textInputProps={{ keyboardType: "phone-pad", maxLength: 10 }}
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
                label="Tạo tài khoản"
                loading={submitting}
                onPress={form.handleSubmit(onSubmit)}
              />

              <SocialAuthButtons mode="register" />

              <Text style={styles.helperText}>
                Bạn đã có tài khoản?{" "}
                <Link
                  href={"/login"}
                  style={styles.link}
                >
                  {t("Đăng nhập")}
                </Link>
              </Text>
      </AuthScaffold>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  eyeButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  helperText: { textAlign: "center", color: Colors.TextMuted, fontFamily: Typography.body, fontSize: 14 },
  link: { color: Colors.Primary, fontFamily: Typography.semibold, textDecorationLine: "underline" },
});
