import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { TextInput } from "@/components/ui/LocalizedTextInput";
import { Alert } from "@/utils/localized-alert";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import {
  addAddress,
  ensureOneAddressFromString,
  getAddressList,
  getSelectedAddress,
  removeAddress,
  setSelectedAddress,
  TUserAddress,
  updateAddress,
} from "@/utils/address-storage";
import * as Location from "expo-location";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  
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

function buildAddressFromNominatimDisplay(displayName?: string) {
  return ensureOneAddressFromString(displayName || "");
}

export function Address() {
  // ====== list state ======
  const [list, setList] = useState<TUserAddress[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);

  // ====== modal add/edit ======
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<TUserAddress | null>(null);

  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);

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
      "User-Agent": "XuanNhaXanhApp/1.0 (support: contact@xuannhaxanh.local)",
    };
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setLoadingList(true);
      const [addrList, selected] = await Promise.all([
        getAddressList(),
        getSelectedAddress(),
      ]);
      setList(addrList);
      setSelectedId(selected?.id || null);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const runSearch = async (q: string) => {
    const query = q.trim();
    if (query.length < 3) {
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
        `&q=${encodeURIComponent(query)}` +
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

  const onChangeAddress = (text: string) => {
    setAddress(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(text), 600);
  };

  const pickSuggestion = (item: TNominatimItem) => {
    const picked = buildAddressFromNominatimDisplay(item.display_name);
    const pickedLat = Number(item.lat);
    const pickedLon = Number(item.lon);

    setAddress(picked);
    setLat(Number.isFinite(pickedLat) ? pickedLat : null);
    setLon(Number.isFinite(pickedLon) ? pickedLon : null);
    setSuggestions([]);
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
    return buildAddressFromNominatimDisplay(data?.display_name);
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
        setSuggestions([]);
      } else {
        Alert.alert("Thông báo", "Không lấy được địa chỉ chi tiết, bạn thử lại nhé.");
      }
    } catch (error) {
      console.log(error);
      Alert.alert("Lỗi", "Không lấy được vị trí/địa chỉ. Bạn thử lại giúp mình nhé.");
    } finally {
      setLoadingGPS(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setAddress("");
    setNote("");
    setLat(null);
    setLon(null);
    setSuggestions([]);
    setModalVisible(true);
  };

  const openEdit = (item: TUserAddress) => {
    setEditing(item);
    setAddress(item.address || "");
    setNote(item.note || "");
    setLat(item.lat ?? null);
    setLon(item.lon ?? null);
    setSuggestions([]);
    setModalVisible(true);
  };

  const handleSelectAsDefault = async (item: TUserAddress) => {
    await setSelectedAddress(item.id);
    setSelectedId(item.id);
    router.back();
  };

  const handleSaveModal = async () => {
    const addr = ensureOneAddressFromString(address);
    if (!addr) {
      Alert.alert("Thiếu thông tin", "Bạn nhập hoặc chọn địa chỉ trước nhé.");
      return;
    }

    if (editing?.id) {
      await updateAddress(editing.id, { address: addr, note, lat, lon });
      await setSelectedAddress(editing.id);
      setSelectedId(editing.id);
    } else {
      const created = await addAddress({ address: addr, note, lat, lon });
      setSelectedId(created.id);
    }

    setModalVisible(false);
    await loadAll();
  };

  const handleDelete = (item: TUserAddress) => {
    Alert.alert("Xóa địa chỉ", "Bạn chắc chắn muốn xóa địa chỉ này?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          await removeAddress(item.id);
          await loadAll();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.Background }}>
      <View style={{ flex: 1 }}>
        {loadingList ? (
          <View style={{ paddingTop: 24, alignItems: "center" }}>
            <ActivityIndicator />
          </View>
        ) : (
          <View style={{ flex: 1, paddingHorizontal: Sizes.md, paddingTop: Sizes.md }}>
            <View
              style={{
                backgroundColor: Colors.Surface,
                borderRadius: Radius.lg,
                borderWidth: 1,
                borderColor: Colors.Border,
                ...Shadows.soft,
                overflow: "hidden",
              }}
            >
              <TouchableOpacity
                onPress={openAdd}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingVertical: Sizes.sm,
                  paddingHorizontal: Sizes.sm,
                  borderBottomWidth: 1,
                  borderBottomColor: "#f2f2f2",
                }}
              >
                <Text style={{ fontSize: Sizes.wpx(15), fontFamily: Typography.semibold, color: Colors.Text }}>
                  Thêm địa chỉ mới
                </Text>
                <Text style={{ color: Colors.Primary, fontSize: Sizes.wpx(22) }}>›</Text>
              </TouchableOpacity>

              {list.length === 0 ? (
                <View style={{ padding: Sizes.sm }}>
                  <Text style={{ color: Colors.TextMuted, fontFamily: Typography.body }}>
                    Chưa có địa chỉ nào. Bấm “Thêm địa chỉ mới” để tạo.
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={list}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => {
                    const isSelected = item.id === selectedId;

                    return (
                      <TouchableOpacity
                        onPress={() => openEdit(item)}
                        activeOpacity={0.85}
                        style={{
                          paddingVertical: Sizes.sm,
                          paddingHorizontal: Sizes.sm,
                          borderBottomWidth: 1,
                          borderBottomColor: "#f2f2f2",
                          backgroundColor: isSelected ? Colors.PrimarySoft : Colors.Surface,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "flex-start",
                            justifyContent: "space-between",
                            gap: 10,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: Sizes.wpx(15), fontFamily: Typography.bold, color: Colors.Text }}>
                              {item.address?.split(",")[0] || "Địa chỉ"}
                            </Text>

                            <Text
                              style={{ marginTop: 4, color: Colors.TextMuted, fontSize: Sizes.wpx(13), fontFamily: Typography.body }}
                              numberOfLines={2}
                            >
                              {item.address}
                            </Text>

                            {item.note ? (
                              <Text
                                style={{ marginTop: 4, color: Colors.TextMuted, fontSize: Sizes.wpx(12), fontFamily: Typography.body }}
                                numberOfLines={1}
                              >
                                Ghi chú: {item.note}
                              </Text>
                            ) : null}

                            <TouchableOpacity
                              onPress={() => handleDelete(item)}
                              style={{ marginTop: 8, alignSelf: "flex-start" }}
                            >
                              <Text style={{ color: Colors.Error, fontSize: Sizes.wpx(12), fontFamily: Typography.semibold }}>Xóa</Text>
                            </TouchableOpacity>
                          </View>

                          {}
                          <View style={{ alignItems: "flex-end", gap: 10 }}>
                            <TouchableOpacity onPress={() => openEdit(item)} style={{ paddingLeft: 6 }}>
                              <Text style={{ color: Colors.Primary, fontFamily: Typography.semibold }}>Sửa</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              onPress={() => handleSelectAsDefault(item)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 999,
                                backgroundColor: isSelected ? Colors.Primary : Colors.Surface,
                                borderWidth: 1,
                                borderColor: isSelected ? Colors.Primary : "#ddd",
                              }}
                            >
                              <Text
                                style={{
                                  color: isSelected ? Colors.OnPrimary : Colors.Text,
                                  fontSize: 12,
                                  fontWeight: "700",
                                }}
                              >
                                {isSelected ? "Đang dùng" : "Chọn"}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  }}
                />
              )}
            </View>
          </View>
        )}
      </View>

      {}
      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: Colors.Background }}>
          <View
            style={{
              paddingHorizontal: Sizes.md,
              paddingVertical: Sizes.sm,
              borderBottomWidth: 1,
              borderBottomColor: "#eee",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <TouchableOpacity onPress={() => setModalVisible(false)} style={{ width: 60 }}>
              <Text style={{ color: Colors.Primary, fontSize: 14, fontFamily: Typography.semibold }}>Đóng</Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 16, fontWeight: "700" }}>
              {editing ? "Sửa địa chỉ" : "Thêm địa chỉ"}
            </Text>

            <View style={{ width: 60 }} />
          </View>

          <View style={{ flex: 1, padding: Sizes.md }}>
            <LabeledInput
              label="Địa chỉ giao hàng"
              value={address}
              onChangeText={onChangeAddress}
              placeholder="Ví dụ: 12 Lê Lợi, Phường Bến Nghé, Quận 1"
              multiline
            />

            {(loadingSuggest || suggestions.length > 0) && (
              <View
                style={{
                  backgroundColor: Colors.Surface,
                  borderWidth: 1,
                  borderColor: "#eee",
                  borderRadius: Radius.md,
                  marginTop: -Sizes.sm,
                  marginBottom: Sizes.md,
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

            <LabeledInput
              label="Ghi chú (tòa nhà, số tầng, vv.)"
              value={note}
              onChangeText={setNote}
              placeholder="Ví dụ: Chung cư A, tầng 10, phòng 1005"
              multiline
            />

            <TouchableOpacity
              onPress={handleGetLocation}
              disabled={loadingGPS}
              style={{
                marginTop: Sizes.sm,
                marginBottom: Sizes.lg,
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
                  <Text style={{ color: Colors.Primary, fontWeight: "600" }}>Đang lấy GPS...</Text>
                </View>
              ) : (
                <Text style={{ color: Colors.Primary, fontWeight: "600" }}>
                  Lấy vị trí GPS hiện tại
                </Text>
              )}
            </TouchableOpacity>

            {(lat !== null && lon !== null) && (
              <Text style={{ color: Colors.TextMuted, marginBottom: Sizes.md }}>
                Tọa độ đã chọn: {lat.toFixed(6)}, {lon.toFixed(6)}
              </Text>
            )}

            <TouchableOpacity
              onPress={handleSaveModal}
              style={{
                backgroundColor: Colors.Primary,
                paddingVertical: Sizes.sm,
                minHeight: 52,
                borderRadius: Radius.md,
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: Colors.OnPrimary,
                  fontFamily: Typography.bold,
                  fontSize: Sizes.wpx(16),
                }}
              >
                Lưu địa chỉ
              </Text>
            </TouchableOpacity>

            {}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function LabeledInput(props: any) {
  const { label, ...inputProps } = props;
  return (
    <View style={{ marginBottom: Sizes.md }}>
      <Text style={{ marginBottom: Sizes.xs, fontSize: Sizes.wpx(14), fontWeight: "600" }}>
        {label}
      </Text>
      <TextInput
        {...inputProps}
        autoCorrect={false}
        style={{
          borderWidth: 1,
          borderColor: "#ddd",
          borderRadius: Radius.md,
          paddingHorizontal: Sizes.sm,
          paddingVertical: Sizes.xs,
          backgroundColor: Colors.Surface,
          textAlignVertical: inputProps.multiline ? "top" : "center",
          minHeight: inputProps.multiline ? 60 : undefined,
        }}
      />
    </View>
  );
}
