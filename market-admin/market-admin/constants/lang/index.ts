"use client";

import { vi, type TranslationKeys } from "./vi";
import { en } from "./en";

export type Locale = "vi" | "en";

export const translations = { vi, en } as const;

type DeepWidenStrings<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends object
      ? DeepWidenStrings<T[K]>
      : T[K];
};

export type Translation = DeepWidenStrings<typeof vi>;

let currentLocale: Locale = "vi";

export function setLocale(locale: Locale) {
  currentLocale = locale;
}

export function getLocale(): Locale {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("admin_locale") as Locale | null;
    if (stored && (stored === "vi" || stored === "en")) {
      return stored;
    }
  }
  return currentLocale;
}

export function t(): Translation {
  return translations[getLocale()];
}

export { vi, en };
export type { TranslationKeys };
