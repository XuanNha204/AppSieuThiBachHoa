import { Input } from "@/elements";
import { Colors, SCREEN_HEIGHT, Sizes } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { Image } from "expo-image";
import { router } from "expo-router";
import { FormProvider, useForm } from "react-hook-form";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export type TForgotPasswordForm = { email: string };

export default function ForgotPassword() {
  const form = useForm<TForgotPasswordForm>({
    defaultValues: { email: "" },
    mode: "all",
  });

  const onSubmit = async (data: TForgotPasswordForm) => {
    try {
      console.log("forgot password data ~ ", data);

      const response = await REQUEST_API.forgotPassword({
        email: data.email,
      });

      console.log("forgot-password response ~ ", response);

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
        (Array.isArray(backendMsg) ? backendMsg[0] : backendMsg) ||
        error?.message ||
        "Không thể xử lý yêu cầu. Vui lòng kiểm tra lại email hoặc thử lại sau.";

      Alert.alert("Lỗi", msg);
    }
  };

  return (
    <FormProvider {...form}>
      <View style={styles.container}>
        <Image
          source={require("../assets/photos/logo.jpg")}
          style={{ position: "absolute", inset: 0, objectFit: "cover" }}
        />

        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.3)",
            alignItems: "center",
            paddingTop: SCREEN_HEIGHT / 10,
          }}
        >
          <View style={styles.card}>
            {/* Câu chào lớn */}
            <Text style={styles.welcomeTitle}>
              Chợ nhà mình xin chào!
            </Text>

            {/* Tiêu đề nhỏ */}
            <Text style={styles.screenTitle}>Quên mật khẩu</Text>

            {/* Mô tả ngắn */}
            <Text style={styles.description}>
              Nhập email đã đăng ký. Hệ thống sẽ tạo mật khẩu mới và gửi qua
              email cho bạn.
            </Text>

            <View style={{ gap: Sizes.md }}>
              <Input
                name="email"
                rules={{
                  required: {
                    value: true,
                    message: "This field is required!",
                  },
                }}
                label="Email"
                placeholder="Email"
              />

              <TouchableOpacity
                onPress={form.handleSubmit(onSubmit)}
                style={styles.submitButton}
              >
                <Text style={styles.submitText}>Gửi mật khẩu mới</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.replace("/login")}
                style={{ marginTop: Sizes.sm, alignItems: "center" }}
              >
                <Text style={styles.backLoginText}>
                  Quay lại Đăng nhập
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
    position: "relative",
  },
  card: {
    width: "90%",
    paddingHorizontal: Sizes.md,
    paddingVertical: Sizes["2xl"],
    backgroundColor: Colors.Background,
    borderRadius: Sizes.lg,
  },
  welcomeTitle: {
    fontSize: 26, // chữ to hơn
    fontWeight: "700",
    color: Colors.Secondary,
    textAlign: "center",
  },
  screenTitle: {
    fontSize: Sizes.lg,
    fontWeight: "600",
    color: Colors.Secondary,
    textAlign: "center",
    marginTop: Sizes["2xs"],
  },
  description: {
    fontSize: Sizes.sm,
    color: Colors.Secondary,
    textAlign: "center",
    paddingTop: Sizes["2xs"],
    paddingBottom: Sizes.xl,
  },
  submitButton: {
    backgroundColor: Colors.Secondary,
    paddingVertical: Sizes.sm,
    borderRadius: Sizes.sm,
    alignItems: "center",
  },
  submitText: {
    fontWeight: "500",
    color: Colors.Background,
  },
  backLoginText: {
    fontSize: Sizes.sm,
    color: Colors.Secondary,
    textDecorationLine: "underline",
  },
});
