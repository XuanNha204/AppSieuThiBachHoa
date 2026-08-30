// utils/address-storage.ts
import AsyncStorage from "@react-native-async-storage/async-storage";

export type TUserAddress = {
  id: string;
  address: string;
  note?: string;
  lat?: number | null;
  lon?: number | null;
  createdAt: number;
  updatedAt: number;
};

const ADDR_LIST_KEY = "xuannhaxanh_addresses";
const SELECTED_ADDR_KEY = "xuannhaxanh_selected_address_id";

function now() {
  return Date.now();
}

export function ensureOneAddressFromString(raw?: string | null): string {
  if (!raw) return "";
  return String(raw).replace(/\s+/g, " ").trim();
}

export async function getAddressList(): Promise<TUserAddress[]> {
  try {
    const raw = await AsyncStorage.getItem(ADDR_LIST_KEY);
    const list = raw ? (JSON.parse(raw) as TUserAddress[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function setAddressList(list: TUserAddress[]) {
  await AsyncStorage.setItem(ADDR_LIST_KEY, JSON.stringify(list));
}

export async function getSelectedAddress(): Promise<TUserAddress | null> {
  try {
    const selectedId = await AsyncStorage.getItem(SELECTED_ADDR_KEY);
    const list = await getAddressList();
    if (!selectedId) return list[0] || null;
    return list.find((x) => x.id === selectedId) || list[0] || null;
  } catch {
    return null;
  }
}

export async function setSelectedAddress(id: string) {
  await AsyncStorage.setItem(SELECTED_ADDR_KEY, id);
}

export async function addAddress(payload: Omit<TUserAddress, "id" | "createdAt" | "updatedAt">) {
  const list = await getAddressList();
  const id = `addr_${Math.random().toString(16).slice(2)}_${Date.now()}`;
  const item: TUserAddress = {
    id,
    address: ensureOneAddressFromString(payload.address),
    note: payload.note || "",
    lat: payload.lat ?? null,
    lon: payload.lon ?? null,
    createdAt: now(),
    updatedAt: now(),
  };
  const next = [item, ...list];
  await setAddressList(next);
  await setSelectedAddress(item.id);
  return item;
}

export async function updateAddress(
  id: string,
  patch: Partial<Pick<TUserAddress, "address" | "note" | "lat" | "lon">>
) {
  const list = await getAddressList();
  const next = list.map((x) => {
    if (x.id !== id) return x;
    return {
      ...x,
      address: patch.address !== undefined ? ensureOneAddressFromString(patch.address) : x.address,
      note: patch.note !== undefined ? patch.note : x.note,
      lat: patch.lat !== undefined ? patch.lat : x.lat,
      lon: patch.lon !== undefined ? patch.lon : x.lon,
      updatedAt: now(),
    };
  });
  await setAddressList(next);
  return next.find((x) => x.id === id) || null;
}

export async function removeAddress(id: string) {
  const list = await getAddressList();
  const next = list.filter((x) => x.id !== id);
  await setAddressList(next);

  const selectedId = await AsyncStorage.getItem(SELECTED_ADDR_KEY);
  if (selectedId === id) {
    if (next[0]?.id) await setSelectedAddress(next[0].id);
    else await AsyncStorage.removeItem(SELECTED_ADDR_KEY);
  }
}
