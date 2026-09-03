import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { Input } from "@/elements";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Colors, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { router } from "expo-router";
import { FormProvider, useForm } from "react-hook-form";
import { StyleSheet } from "react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "@/i18n";

export type TForgotPasswordForm = { email: string };

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<TForgotPasswordForm>({
    defaultValues: { email: "" },
    mode: "all",
  });

  const onSubmit = async (data: TForgotPasswordForm) => {
    try {
      setSubmitting(true);
      const response = await REQUEST_API.forgotPassword({
        email: data.email.trim().toLowerCase(),
      });

      if (response) {
        Alert.alert(
          "Thành công",
          "Mật khẩu mới đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư.",
          [
            {
              text: "OK",
              onPress: () => router.replace("/login"),
            },
          ]
        );
      }
    } catch (error: any) {
      console.log(
        "error forgot-password ~ ",
        JSON.stringify(error?.response?.data || error, null, 2)
      );

      const backendMsg = error?.response?.data?.message;
      const msg =
        translateApiError(backendMsg) ||
        error?.message ||
        t("Không thể xử lý yêu cầu. Vui lòng kiểm tra lại email hoặc thử lại sau.");

      Alert.alert("Lỗi", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormProvider {...form}>
      <AuthScaffold
        eyebrow="Khôi phục tài khoản"
        title="Tìm lại lối về khu vườn"
        description="Nhập email đã đăng ký. Mật khẩu mới sẽ được gửi trực tiếp đến hộp thư của bạn."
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

              <PrimaryButton
                label="Gửi mật khẩu mới"
                loading={submitting}
                onPress={form.handleSubmit(onSubmit)}
              />

              <TouchableOpacity
                onPress={() => router.replace("/login")}
                style={styles.backButton}
              >
                <Text style={styles.backLoginText}>
                  Quay lại Đăng nhập
                </Text>
              </TouchableOpacity>
      </AuthScaffold>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  backButton: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  backLoginText: {
    fontSize: 14,
    fontFamily: Typography.semibold,
    color: Colors.Primary,
    textDecorationLine: "underline",
  },
});
