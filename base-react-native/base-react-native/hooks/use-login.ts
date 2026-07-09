import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";

export function useLogin() {
  const [account, setAccount] = useState();

  const getAccount = async () => {
    try {
      const jsonValue = await AsyncStorage.getItem("@account");
      return jsonValue != null ? JSON.parse(jsonValue) : null;
    } catch (e) {
      // read error
    }

    console.log("Done.");
  };

//   const login = () => {

//   }
}
