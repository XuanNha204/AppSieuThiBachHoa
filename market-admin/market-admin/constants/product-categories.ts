/**
 * Category constants - mirrors backend src/config/constants/category.ts
 * Database stores English keys in kebab-case (vegetable, meat, seafood, dry-food, spice,
 * beverage, snack, frozen-food, instant-food, dairy, grain, houseware, personal-care, cleaning, pet)
 * UI displays Vietnamese labels
 *
 * IMPORTANT: Keep kebab-case only. No snake_case allowed.
 */
export const PRODUCT_CATEGORIES = [
  { value: "vegetable",      label: "Rau, hoa, quả" },
  { value: "meat",         label: "Thịt" },
  { value: "seafood",      label: "Hải sản" },
  { value: "dry-food",     label: "Đồ khô" },
  { value: "spice",        label: "Gia vị" },
  { value: "beverage",      label: "Đồ uống" },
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

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]["value"];

export const PRODUCT_CATEGORY_VALUES = PRODUCT_CATEGORIES.map((c) => c.value);
export const PRODUCT_CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  PRODUCT_CATEGORIES.map((c) => [c.value, c.label])
);

export const PRODUCT_CATEGORY_LABELS_TO_VALUES: Record<string, string> = Object.fromEntries(
  PRODUCT_CATEGORIES.map((c) => [c.label, c.value])
);

export const CATEGORY_SELECT_OPTIONS = [
  { key: "all", label: "Tất cả" },
  ...PRODUCT_CATEGORIES.map((c) => ({ key: c.value, label: c.label })),
] as const;

export function getCategoryLabel(key: string | undefined | null): string {
  if (!key) return "Khác";
  return PRODUCT_CATEGORY_LABELS[key] ?? key;
}
