import i18n from "@/i18n";

export const formatVND = (value?: number) => {
  if (value === null || value === undefined) return "0 ₫";

  return new Intl.NumberFormat(i18n.language === "en" ? "en-US" : "vi-VN", {
    // style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
};
