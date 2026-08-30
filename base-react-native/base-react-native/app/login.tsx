import { Icon, Input } from "@/elements";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Colors, Sizes, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, router } from "expo-router";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";

export type TLoginForm = { email: string; password: string };

export default function Login() {
  const form = useForm<TLoginForm>({
    defaultValues: { email: "", password: "" },
    mode: "all",
  });

  const [showPass, setShowPass] = useState(false);

  const onSubmit = async (data: TLoginForm) => {
    try {
      const response = await REQUEST_API.login(data);
      if (response?.success && response?.data?.accessToken) {
        await AsyncStorage.setItem("accessToken", response.data.accessToken);
        router.replace("/(tabs)");
      } else {
        Alert.alert("Lỗi", "Đăng nhập thất bại. Vui lòng thử lại.");
      }
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        "Đăng nhập không thành công. Vui lòng kiểm tra lại Email / Mật khẩu.";
      Alert.alert("Lỗi đăng nhập", msg);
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
                    message: "This field is required!",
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
                    message: "This field is required!",
                  },
                }}
                label="Mật khẩu"
                placeholder="Mật khẩu"
                textInputProps={{ secureTextEntry: !showPass }}
                renderIconRight={() => {
                  return (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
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

              <PrimaryButton label="Đăng nhập" onPress={form.handleSubmit(onSubmit)} />

              <Text style={styles.helperText}>
                Bạn chưa có tài khoản?{" "}
                <Link
                  href={"/register"}
                  style={styles.link}
                >
                  Đăng ký
                </Link>
              </Text>

              <Link
                href={"/forgot-password"}
                style={[styles.link, styles.forgotLink]}
              >
                Quên mật khẩu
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
