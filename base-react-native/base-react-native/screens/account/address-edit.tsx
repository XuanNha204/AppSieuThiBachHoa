import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
// screens/account/address-edit.tsx
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import {
    getAddressList,
    getSelectedAddress,
    setSelectedAddress,
    TUserAddress,
    addAddress,
    updateAddress,
} from "@/utils/address-storage";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type TNominatimItem = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
};

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";

export default function AddressEdit() {
  const params = useLocalSearchParams<any>();
  const mode = String(params?.mode || "create"); // create | edit
  const editId = params?.id ? String(params.id) : null;

  const [label, setLabel] = useState("Địa chỉ");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lon, setLon] = useState<number | undefined>(undefined);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<TNominatimItem[]>([]);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [loadingGPS, setLoadingGPS] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<any>(null);

  const nominatimHeaders = useMemo(() => {
    return {
      Accept: "application/json",
      "Accept-Language": "vi",
      // @ts-ignore
      "User-Agent": "XuanNhaXanhApp/1.0",
    };
  }, []);

  useEffect(() => {
    // load data nếu edit
    (async () => {
      if (mode !== "edit" || !editId) return;
      const list = await getAddressList();
      const found = list.find((x) => x.id === editId);
      if (!found) return;
      setLabel("Địa chỉ");
      setAddress(found.address || "");
      setQuery(found.address || "");
      setLat(found.lat ?? undefined);
      setLon(found.lon ?? undefined);
    })();
  }, [mode, editId]);

  const runSearch = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoadingSuggest(true);
    try {
      const url =
        `${NOMINATIM_BASE}/search?format=jsonv2` +
        `&q=${encodeURIComponent(trimmed)}` +
        `&countrycodes=vn&addressdetails=1&limit=8`;

      const res = await fetch(url, {
        method: "GET",
        headers: nominatimHeaders as any,
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Search failed: ${res.status}`);
      const data = (await res.json()) as TNominatimItem[];
      setSuggestions(Array.isArray(data) ? data : []);
    } catch (e: any) {
      if (String(e?.name).includes("Abort")) return;
      setSuggestions([]);
    } finally {
      setLoadingSuggest(false);
    }
  };

  const onChangeQuery = (text: string) => {
    setQuery(text);
    setAddress(text);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(text), 600);
  };

  const pickSuggestion = (item: TNominatimItem) => {
    const picked = (item.display_name || "").trim();
    const pickedLat = Number(item.lat);
    const pickedLon = Number(item.lon);

    setAddress(picked);
    setQuery(picked);
    setSuggestions([]);

    if (Number.isFinite(pickedLat)) setLat(pickedLat);
    if (Number.isFinite(pickedLon)) setLon(pickedLon);
  };

  const reverseFromCoords = async (latitude: number, longitude: number) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const url =
      `${NOMINATIM_BASE}/reverse?format=jsonv2` +
      `&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;

    const res = await fetch(url, {
      method: "GET",
      headers: nominatimHeaders as any,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Reverse failed: ${res.status}`);
    const data = await res.json();
    return String(data?.display_name || "").trim();
  };

  const handleGetLocation = async () => {
    try {
      setLoadingGPS(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Thông báo", "Ứng dụng chưa được cấp quyền truy cập vị trí.");
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const latitude = loc.coords.latitude;
      const longitude = loc.coords.longitude;

      setLat(latitude);
      setLon(longitude);

      const detailAddress = await reverseFromCoords(latitude, longitude);
      if (detailAddress) {
        setAddress(detailAddress);
        setQuery(detailAddress);
        setSuggestions([]);
      }
    } catch (e) {
      console.log(e);
      Alert.alert("Lỗi", "Không lấy được vị trí/địa chỉ. Bạn thử lại nhé.");
    } finally {
      setLoadingGPS(false);
    }
  };

  const handleSave = async () => {
    const trimmed = address.trim();
    if (!trimmed) {
      Alert.alert("Thiếu thông tin", "Bạn nhập hoặc chọn địa chỉ trước nhé.");
      return;
    }

    if (mode === "edit" && editId) {
      await updateAddress(editId, {
        address: trimmed,
        lat: lat ?? null,
        lon: lon ?? null,
      });
    } else {
      const newAddr = await addAddress({
        address: trimmed,
        lat: lat ?? null,
        lon: lon ?? null,
      });
    }

    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.Background }}>
      <View style={{ flex: 1, padding: Sizes.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: Sizes.wpx(20), fontFamily: Typography.heading, color: Colors.Text }}>
            {mode === "edit" ? "Sửa địa chỉ" : "Thêm địa chỉ"}
          </Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={{ color: Colors.Primary, fontFamily: Typography.semibold }}>Đóng</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: Sizes.md }} />

        {/* Label optional */}
        <Text style={{ fontWeight: "600", marginBottom: 6 }}>Tên gợi nhớ</Text>
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder="Ví dụ: Công ty / Nhà"
          style={{
            borderWidth: 1,
            borderColor: "#ddd",
            borderRadius: Radius.md,
            paddingHorizontal: Sizes.sm,
            paddingVertical: Sizes.sm,
            backgroundColor: Colors.Surface,
            marginBottom: Sizes.md,
          }}
        />

        <Text style={{ fontWeight: "600", marginBottom: 6 }}>Địa chỉ giao hàng</Text>
        <TextInput
          value={query}
          onChangeText={onChangeQuery}
          placeholder="Nhập địa chỉ cụ thể (số nhà + đường...)"
          multiline
          style={{
            borderWidth: 1,
            borderColor: "#ddd",
            borderRadius: Radius.md,
            paddingHorizontal: Sizes.sm,
            paddingVertical: Sizes.sm,
            backgroundColor: Colors.Surface,
            minHeight: 70,
            textAlignVertical: "top",
          }}
        />

        {/* Suggest */}
        {(loadingSuggest || suggestions.length > 0) && (
          <View
            style={{
              backgroundColor: Colors.Surface,
              borderWidth: 1,
              borderColor: "#eee",
              borderRadius: Radius.md,
              marginTop: Sizes.sm,
              overflow: "hidden",
            }}
          >
            {loadingSuggest ? (
              <View style={{ padding: Sizes.sm, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <ActivityIndicator />
                <Text style={{ color: Colors.TextMuted }}>Đang gợi ý địa chỉ...</Text>
              </View>
            ) : (
              <FlatList
                keyboardShouldPersistTaps="handled"
                data={suggestions}
                keyExtractor={(item) => String(item.place_id)}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => pickSuggestion(item)}
                    style={{
                      paddingVertical: Sizes.sm,
                      paddingHorizontal: Sizes.sm,
                      borderBottomWidth: 1,
                      borderBottomColor: "#f2f2f2",
                    }}
                  >
                    <Text style={{ fontSize: Sizes.wpx(14), color: Colors.Text, fontFamily: Typography.body }}>
                      {item.display_name}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        )}

        <TouchableOpacity
          onPress={handleGetLocation}
          disabled={loadingGPS}
          style={{
            marginTop: Sizes.md,
            backgroundColor: Colors.Surface,
            borderRadius: Radius.md,
            paddingVertical: Sizes.sm,
            alignItems: "center",
            borderWidth: 1,
            borderColor: Colors.Primary,
            opacity: loadingGPS ? 0.7 : 1,
          }}
        >
          {loadingGPS ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <ActivityIndicator />
              <Text style={{ color: Colors.Primary, fontWeight: "700" }}>
                Đang lấy GPS...
              </Text>
            </View>
          ) : (
            <Text style={{ color: Colors.Primary, fontWeight: "700" }}>
              Lấy vị trí GPS hiện tại
            </Text>
          )}
        </TouchableOpacity>

        {(lat != null && lon != null) && (
          <Text style={{ marginTop: Sizes.sm, color: Colors.TextMuted, fontFamily: Typography.body }}>
            Tọa độ: {lat.toFixed(6)}, {lon.toFixed(6)}
          </Text>
        )}

        <View style={{ flex: 1 }} />

        <TouchableOpacity
          onPress={handleSave}
          style={{
            backgroundColor: Colors.Primary,
            paddingVertical: Sizes.sm,
            minHeight: 52,
            borderRadius: Radius.md,
            ...Shadows.soft,
            alignItems: "center",
          }}
        >
          <Text style={{ color: Colors.OnPrimary, fontFamily: Typography.bold, fontSize: Sizes.wpx(16) }}>
            Lưu địa chỉ
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
