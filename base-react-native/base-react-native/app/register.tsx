import { Icon, Input } from "@/elements";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Colors, Sizes, Typography } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { Link, router } from "expo-router";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";

export type TRegisterForm = { name: string; email: string; password: string };

export default function Register() {
  const form = useForm<TRegisterForm>({
    defaultValues: { name: "", email: "", password: "" },
    mode: "all",
  });

  const [showPass, setShowPass] = useState(false);

  const onSubmit = async (data: TRegisterForm) => {
    try {
      console.log("data ~ ", data);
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
      console.log("error register ~ ", error);

      // cố gắng lấy message cụ thể từ backend
      let msg = "Đăng ký không thành công. Vui lòng thử lại.";

      const apiMsg = error?.response?.data?.message;
      if (typeof apiMsg === "string") {
        msg = apiMsg;
      } else if (Array.isArray(apiMsg) && apiMsg.length > 0) {
        msg = apiMsg[0];
      }

      // ❌ THÔNG BÁO LỖI (ví dụ: Tài khoản đã tồn tại)
      Alert.alert("Lỗi đăng ký", msg);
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
                    message: "This field is required!",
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

              <PrimaryButton label="Tạo tài khoản" onPress={form.handleSubmit(onSubmit)} />

              <Text style={styles.helperText}>
                Bạn đã có tài khoản?{" "}
                <Link
                  href={"/login"}
                  style={styles.link}
                >
                  Đăng nhập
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
