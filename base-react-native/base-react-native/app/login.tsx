import { Icon, Input } from "@/elements";
import { Colors, SCREEN_HEIGHT, Sizes } from "@/utils";
import { REQUEST_API } from "@/utils/api/request";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
              Đăng nhập
            </Text>

            <View
              style={{
                gap: Sizes.md,
              }}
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
                  Đăng nhập
                </Text>
              </TouchableOpacity>

              <Text style={{ textAlign: "center" }}>
                Bạn chưa có tài khoản?{" "}
                <Link
                  href={"/register"}
                  style={{
                    fontWeight: "500",
                    color: Colors.Secondary,
                    textDecorationStyle: "solid",
                    textDecorationColor: Colors.Secondary,
                    textDecorationLine: "underline",
                  }}
                >
                  Đăng ký
                </Link>
              </Text>

              <Link
                href={"/forgot-password"}
                style={{
                  marginTop: Sizes.sm,
                  alignSelf: "flex-end",
                  fontWeight: "500",
                  color: Colors.Secondary,
                  textDecorationStyle: "solid",
                  textDecorationColor: Colors.Secondary,
                  textDecorationLine: "underline",
                }}
              >
                Quên mật khẩu
              </Link>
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
