import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en, vi } from "./resources";

export type AppLanguage = "vi" | "en";

export const LANGUAGE_STORAGE_KEY = "app_language_v1";

void i18n.use(initReactI18next).init({
  resources: { vi, en },
  lng: "vi",
  fallbackLng: "vi",
  supportedLngs: ["vi", "en"],
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export async function initializeLanguage() {
  const storedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  const language: AppLanguage = storedLanguage === "en" ? "en" : "vi";
  await i18n.changeLanguage(language);
  return language;
}

export async function setAppLanguage(language: AppLanguage) {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  await i18n.changeLanguage(language);
}

export function translateText(value?: string | null): string {
  if (!value) return value ?? "";

  const leading = value.match(/^\s*/)?.[0] ?? "";
  const trailing = value.match(/\s*$/)?.[0] ?? "";
  const core = value.trim();
  if (!core) return value;

  const exact = i18n.t(core, { defaultValue: core });
  if (exact !== core || i18n.language !== "en") {
    return `${leading}${exact}${trailing}`;
  }

  const rules: Array<[RegExp, (...matches: string[]) => string]> = [
    [/^Danh mục (.+)$/, (_, name) => `Category ${translateText(name)}`],
    [
      /^Danh mục "(.+)" hiện chưa có sản phẩm nào\.\nChúng tôi sẽ cập nhật sớm nhất!$/,
      (_, name) =>
        `The “${translateText(name)}” category has no products yet.\nWe'll update it soon!`,
    ],
    [
      /^Không có sản phẩm nào phù hợp với "(.+)"$/,
      (_, query) => `No products match “${query}”`,
    ],
    [/^Xem tất cả sản phẩm (.+)$/, (_, name) => `View all ${translateText(name)} products`],
    [/^Giỏ hàng, (\d+) sản phẩm$/, (_, count) => `Cart, ${count} products`],
    [/^Ưu đãi (\d+)$/, (_, index) => `Offer ${index}`],
    [/^Thêm (.+) vào giỏ hàng$/, (_, name) => `Add ${name} to cart`],
    [/^Đã thêm "(.+)" vào giỏ hàng$/, (_, name) => `Added “${name}” to cart`],
    [
      /^AI đã thêm (\d+) sản phẩm vào giỏ hàng$/,
      (_, count) => `AI added ${count} products to the cart`,
    ],
    [/^Xem sản phẩm (.+)$/, (_, name) => `View ${name}`],
    [/^Yêu thích (.+)$/, (_, name) => `Favorite ${name}`],
    [/^Bỏ yêu thích (.+)$/, (_, name) => `Remove ${name} from favorites`],
    [/^Gợi ý: (.+)$/, (_, suggestion) => `Suggestion: ${translateText(suggestion)}`],
    [/^Lọc đơn hàng: (.+)$/, (_, status) => `Filter orders: ${translateText(status)}`],
    [/^Mã QR thanh toán (.+)$/, (_, amount) => `Payment QR code for ${amount}`],
    [/^Hiện (.+)$/, (_, label) => `Show ${translateText(label)}`],
    [/^Ẩn (.+)$/, (_, label) => `Hide ${translateText(label)}`],
  ];

  for (const [pattern, formatter] of rules) {
    const match = core.match(pattern);
    if (match) {
      return `${leading}${formatter(...match)}${trailing}`;
    }
  }

  return value;
}

export function translateApiError(value: unknown): string {
  const message = Array.isArray(value) ? value[0] : value;
  return translateText(typeof message === "string" ? message : undefined);
}

export default i18n;
