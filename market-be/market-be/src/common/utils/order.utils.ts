/**
 * Shared order utilities
 * Dùng chung cho tất cả service tính revenue/analytics.
 * Nếu thay đổi logic ở đây → tất cả nơi khác tự động update.
 */

/**
 * Returns true if the order should be counted as revenue-generating.
 *
 * Lenient filter - count ANY order that has actual money movement:
 * - completed: COD đã giao thành công
 * - paid: Sepay/VNPay đã thanh toán online
 * - shipping: đang giao hàng (tiền đã thu hoặc đang thu)
 * - pending + payment.status='paid': COD chờ xác nhận nhưng đã paid (hiếm)
 *
 * DO NOT add 'pending' without payment check - pending alone = chưa thanh toán.
 */
export function isRevenueOrder(order: {
  status: string;
  payment?: { status?: string } | null;
}): boolean {
  if (!order) return false;
  if (order.status === 'completed') return true;
  if (order.status === 'paid') return true;
  if (order.status === 'shipping') return true;
  if (order.status === 'pending' && order.payment?.status === 'paid') return true;
  return false;
}

/**
 * Returns true if the order is "counted" for revenue even if in pending state.
 * Used to determine if we should show the order in dashboards with a warning.
 */
export function isPendingRevenueOrder(order: {
  status: string;
  payment?: { status?: string } | null;
}): boolean {
  return order.status === 'pending' && order.payment?.status === 'paid';
}
