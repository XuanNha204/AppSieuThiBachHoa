/**
 * Category constants - SINGLE SOURCE OF TRUTH
 * Database stores English keys in kebab-case (vegetable, meat, seafood, dry-food, spice,
 * beverage, snack, frozen-food, instant-food, dairy, grain, houseware, personal-care, cleaning, pet)
 * UI displays Vietnamese labels
 *
 * IMPORTANT: Keep kebab-case only. No snake_case allowed.
 */
export const CATEGORIES = [
  { value: "vegetable",      label: "Rau, hoa, quả" },
  { value: "meat",         label: "Thịt" },
  { value: "seafood",      label: "Hải sản" },
  { value: "dry-food",     label: "Đồ khô" },
  { value: "spice",        label: "Gia vị" },
  { value: "beverage",     label: "Đồ uống" },
  { value: "snack",        label: "Bánh kẹo & Snack" },
  { value: "frozen-food",  label: "Đồ đông lạnh" },
  { value: "instant-food", label: "Thực phẩm ăn liền" },
  { value: "dairy",        label: "Sữa & sản phẩm từ sữa" },
  { value: "grain",        label: "Gạo, ngũ cốc, mì" },
  { value: "houseware",    label: "Đồ gia dụng" },
  { value: "personal-care",label: "Chăm sóc cá nhân" },
  { value: "cleaning",      label: "Vệ sinh nhà cửa" },
  { value: "pet",           label: "Đồ cho thú cưng" },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]["value"];
export const CATEGORY_VALUES: CategoryValue[] = CATEGORIES.map((c) => c.value);

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label])
);

export const CATEGORY_LABELS_TO_VALUES: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.label, c.value])
);

export const CATEGORY_VALUES_SET = new Set(CATEGORY_VALUES);

export function getCategoryLabel(value: string | undefined | null): string {
  if (!value) return "Khác";
  return CATEGORY_LABELS[value] ?? value;
}

/**
 * Normalize any category value to canonical kebab-case form.
 * Handles: snake_case variants, kebab-case, typos, diacritics.
 */
export function normalizeCategory(raw: string | undefined | null): CategoryValue {
  if (!raw) return "instant-food";

  const val = raw.trim();

  if (CATEGORY_VALUES_SET.has(val as CategoryValue)) {
    return val as CategoryValue;
  }

  // snake_case → kebab-case
  const UNDERSCORE_TO_KEBAB: Record<string, CategoryValue> = {
    dry_food:      "dry-food",
    frozen_food:   "frozen-food",
    instant_food:  "instant-food",
    personal_care: "personal-care",
    dairy_products:"dairy",
    house_wares:   "houseware",
  };
  const kebabVal = UNDERSCORE_TO_KEBAB[val];
  if (kebabVal && CATEGORY_VALUES_SET.has(kebabVal)) {
    return kebabVal;
  }

  // Case-insensitive match against canonical values
  const lower = val.toLowerCase();
  for (const cat of CATEGORIES) {
    if (cat.value.toLowerCase() === lower) return cat.value as CategoryValue;
  }

  // Vietnamese label → kebab-case value
  const labelKey = CATEGORIES.find(
    (c) => c.label.toLowerCase() === lower || c.label === val
  );
  if (labelKey) return labelKey.value as CategoryValue;

  console.warn(`[Category] Unknown value "${val}" — using "instant-food"`);
  return "instant-food";
}
