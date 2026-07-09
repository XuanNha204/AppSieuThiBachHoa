import { Icon, Input } from "@/elements";
import { Colors, SCREEN_HEIGHT, Sizes } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import { Image } from "expo-image";
import { Link, router } from "expo-router";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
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
          "Đăng ký thành công 🎉",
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
          <View
            style={{
              width: "90%",
              paddingHorizontal: Sizes.md,
              paddingVertical: Sizes["2xl"],
              backgroundColor: Colors.Background,
              borderRadius: Sizes.lg,
            }}
          >
            <Text
              style={{
                fontSize: Sizes.xl,
                fontWeight: "bold",
                color: Colors.Secondary,
                textAlign: "center",
              }}
            >
              Chợ nhà mình xin chào
            </Text>
            <Text
              style={{
                fontSize: Sizes.lg,
                fontWeight: "600",
                color: Colors.Secondary,
                paddingTop: Sizes["2xs"],
                paddingBottom: Sizes.xl,
                textAlign: "center",
              }}
            >
              Đăng ký
            </Text>

            <View
              style={{
                gap: Sizes.md,
              }}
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
                placeholder="Tên đăng ký"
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
                placeholder="Email"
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
                    <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                      <Icon
                        type="feather"
                        name={showPass ? "eye" : "eye-off"}
                        size={Sizes.md}
                      />
                    </TouchableOpacity>
                  );
                }}
              />

              <TouchableOpacity
                onPress={form.handleSubmit(onSubmit)}
                style={{
                  backgroundColor: Colors.Secondary,
                  paddingVertical: Sizes.sm,
                  borderRadius: Sizes.sm,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontWeight: "500", color: Colors.Background }}>
                  Đăng ký
                </Text>
              </TouchableOpacity>

              <Text style={{ textAlign: "center" }}>
                Bạn đã có tài khoản?{" "}
                <Link
                  href={"/login"}
                  style={{
                    fontWeight: "500",
                    color: Colors.Secondary,
                    textDecorationStyle: "solid",
                    textDecorationColor: Colors.Secondary,
                    textDecorationLine: "underline",
                  }}
                >
                  Đăng nhập
                </Link>
              </Text>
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
});
