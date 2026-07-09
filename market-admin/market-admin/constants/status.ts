export type OrderStatus = "pending" | "paid" | "shipping" | "completed" | "cancelled";
export type DiscountType = "percent" | "fixed";
export type UserRole = "admin" | "user";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "paid",
  "shipping",
  "completed",
  "cancelled",
];

export const ORDER_STATUS_UI: Record<OrderStatus, { label: string; color: string; bgColor: string; borderColor: string }> = {
  pending: {
    label: "Chờ xử lý",
    color: "text-amber-700 dark:text-amber-400",
    bgColor: "bg-amber-50 dark:bg-amber-950/30",
    borderColor: "border-amber-200 dark:border-amber-800",
  },
  paid: {
    label: "Đã thanh toán",
    color: "text-emerald-700 dark:text-emerald-400",
    bgColor: "bg-emerald-50 dark:bg-emerald-950/30",
    borderColor: "border-emerald-200 dark:border-emerald-800",
  },
  shipping: {
    label: "Đang giao",
    color: "text-blue-700 dark:text-blue-400",
    bgColor: "bg-blue-50 dark:bg-blue-950/30",
    borderColor: "border-blue-200 dark:border-blue-800",
  },
  completed: {
    label: "Hoàn thành",
    color: "text-teal-700 dark:text-teal-400",
    bgColor: "bg-teal-50 dark:bg-teal-950/30",
    borderColor: "border-teal-200 dark:border-teal-800",
  },
  cancelled: {
    label: "Đã hủy",
    color: "text-red-700 dark:text-red-400",
    bgColor: "bg-red-50 dark:bg-red-950/30",
    borderColor: "border-red-200 dark:border-red-800",
  },
};

export const DISCOUNT_TYPE_UI: Record<DiscountType, string> = {
  percent: "Phần trăm",
  fixed: "Cố định",
};

export const USER_ROLE_UI: Record<UserRole, string> = {
  admin: "Quản trị",
  user: "Khách hàng",
};

export const STOCK_STATUS = {
  IN_STOCK: { label: "Còn hàng", color: "text-green-600 dark:text-green-400", bgColor: "bg-green-50 dark:bg-green-950/30" },
  LOW_STOCK: { label: "Sắp hết", color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-50 dark:bg-amber-950/30" },
  OUT_OF_STOCK: { label: "Hết hàng", color: "text-red-600 dark:text-red-400", bgColor: "bg-red-50 dark:bg-red-950/30" },
} as const;

export function getStockStatus(stock: number) {
  if (stock <= 0) return STOCK_STATUS.OUT_OF_STOCK;
  if (stock <= 5) return STOCK_STATUS.LOW_STOCK;
  return STOCK_STATUS.IN_STOCK;
}

export function toOrderStatus(v: unknown): OrderStatus {
  const s = String(v ?? "").toLowerCase();
  if (ORDER_STATUSES.includes(s as OrderStatus)) return s as OrderStatus;
  return "pending";
}
