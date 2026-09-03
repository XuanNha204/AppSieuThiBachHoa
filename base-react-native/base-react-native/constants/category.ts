/**
 * Category constants - mirrors backend & admin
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
  { value: "dry-food",    label: "Đồ khô" },
  { value: "spice",       label: "Gia vị" },
  { value: "beverage",     label: "Đồ uống" },
  { value: "snack",       label: "Bánh kẹo & snack" },
  { value: "frozen-food", label: "Đồ đông lạnh" },
  { value: "instant-food", label: "Thực phẩm ăn liền" },
  { value: "dairy",       label: "Sữa & sản phẩm từ sữa" },
  { value: "grain",       label: "Gạo, ngũ cốc, mì" },
  { value: "houseware",   label: "Đồ gia dụng" },
  { value: "personal-care",label: "Chăm sóc cá nhân" },
  { value: "cleaning",     label: "Vệ sinh nhà cửa" },
  { value: "pet",          label: "Đồ cho thú cưng" },
] as const;

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label])
);

export function getCategoryLabel(value: string | undefined | null): string {
  if (!value) return "Khác";
  return CATEGORY_LABELS[value] ?? value;
}
