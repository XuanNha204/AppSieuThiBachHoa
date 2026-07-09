import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect } from "react";

export default function Auth() {
  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem("accessToken");
        if (token) {
          router.replace("/(tabs)");
          return;
        }
        router.replace("/login");
      } catch (error) {
        console.log("error ~ ", error);
      }
    })();
  }, []);

  return null;
}
