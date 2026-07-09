export const formatVND = (value?: number) => {
  if (value === null || value === undefined) return "0 ₫";

  return new Intl.NumberFormat("vi-VN", {
    // style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
};
