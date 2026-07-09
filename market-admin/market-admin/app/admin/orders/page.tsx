"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { orderService, Order } from "@/lib/api-services";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { useSocketClient } from "@/lib/socket";
import {
  ORDER_STATUSES,
  ORDER_STATUS_UI,
  toOrderStatus,
  type OrderStatus,
} from "@/constants/status";
import {
  Package,
  User,
  MapPin,
  Phone,
  CreditCard,
  Clock,
  ChevronRight,
  ShoppingBag,
  X,
  Check,
  Truck,
  Ban,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

function OrderStatusIcon({ status }: { status: OrderStatus }) {
  switch (status) {
    case "pending": return <Clock className="size-4" />;
    case "paid": return <CreditCard className="size-4" />;
    case "shipping": return <Truck className="size-4" />;
    case "completed": return <Check className="size-4" />;
    case "cancelled": return <Ban className="size-4" />;
  }
}

function OrderDetailModal({
  order,
  status,
  onStatusChange,
  onUpdate,
  onClose,
}: {
  order: Order;
  status: OrderStatus;
  onStatusChange: (s: OrderStatus) => void;
  onUpdate: () => void;
  onClose: () => void;
}) {
  const [updating, setUpdating] = useState(false);

  const handleUpdate = async () => {
    setUpdating(true);
    try {
      await onUpdate();
    } finally {
      setUpdating(false);
    }
  };

  const formatVND = (n: number) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n);

  const userName =
    typeof order.userId === "string"
      ? order.userId
      : order.userId?.name ?? "Khách hàng";
  const userEmail =
    typeof order.userId === "object" && order.userId !== null
      ? order.userId?.email ?? ""
      : "";

  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="max-h-[85vh] overflow-y-auto">
      <DialogHeader className="pb-4 border-b">
        <div className="flex items-center justify-between">
          <DialogTitle className="text-lg flex items-center gap-2">
            <ShoppingBag className="size-5 text-green-600" />
            Chi tiết đơn hàng
          </DialogTitle>
          <Button variant="ghost" size="sm" onClick={onClose} className="size-8 p-0">
            <X className="size-4" />
          </Button>
        </div>
        {orderDate && (
          <p className="text-sm text-muted-foreground">Ngày đặt: {orderDate}</p>
        )}
      </DialogHeader>

      <div className="space-y-6 pt-4">
        {/* Customer Info */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Thông tin khách hàng
          </h3>
          <div className="rounded-lg border p-4 space-y-2 bg-muted/30">
            <div className="flex items-center gap-2">
              <User className="size-4 text-muted-foreground" />
              <span className="font-medium">{userName}</span>
            </div>
            {userEmail && (
              <div className="flex items-center gap-2">
                <span className="size-4 text-muted-foreground text-xs flex items-center justify-center">@</span>
                <span className="text-sm text-muted-foreground">{userEmail}</span>
              </div>
            )}
          </div>
        </div>

        {/* Order Items */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Sản phẩm ({order.items.length})
          </h3>
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead className="text-center">SL</TableHead>
                  <TableHead className="text-right">Đơn giá</TableHead>
                  <TableHead className="text-right">Thành tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.items.map((item, idx) => {
                  const productName =
                    typeof item.productId === "string"
                      ? item.productId
                      : item.productId?.name ?? `Sản phẩm ${idx + 1}`;
                  return (
                    <TableRow key={idx}>
                      <TableCell className="font-medium max-w-[200px] truncate">
                        {productName}
                      </TableCell>
                      <TableCell className="text-center">{item.quantity}</TableCell>
                      <TableCell className="text-right">{formatVND(item.price)}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatVND(item.total)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Order Summary */}
        <div className="rounded-lg border p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Tạm tính</span>
            <span>{formatVND(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
              <span>Giảm giá</span>
              <span>-{formatVND(order.discountAmount)}</span>
            </div>
          )}
          <Separator />
          <div className="flex justify-between text-lg font-bold">
            <span>Tổng cộng</span>
            <span className="text-green-600 dark:text-green-400">{formatVND(order.total)}</span>
          </div>
          {order.promotionId && (
            <div className="flex items-center gap-2 pt-1">
              <Badge className="bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300 border-violet-200 dark:border-violet-800">
                Mã: {typeof order.promotionId === "string" ? order.promotionId : order.promotionId?.code}
              </Badge>
            </div>
          )}
        </div>

        {/* Status Timeline */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Cập nhật trạng thái
          </h3>
          <div className="space-y-2">
            {ORDER_STATUSES.map((s, i) => {
              const config = ORDER_STATUS_UI[s];
              const isCurrent = s === status;
              return (
                <div key={s} className="flex items-center gap-3">
                  <div
                    className={`size-8 rounded-full flex items-center justify-center flex-shrink-0 border-2 transition-colors ${
                      isCurrent
                        ? `${config.bgColor} ${config.color} border-current`
                        : "bg-muted text-muted-foreground border-muted"
                    }`}
                  >
                    <OrderStatusIcon status={s} />
                  </div>
                  <div className="flex-1">
                    <span className={`text-sm font-medium ${isCurrent ? config.color : "text-muted-foreground"}`}>
                      {config.label}
                    </span>
                  </div>
                  {i < ORDER_STATUSES.length - 1 && (
                    <div className="absolute left-4 border-l-2 border-muted h-6 ml-3.5 mt-6" style={{ borderLeftWidth: 1 }} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Selector */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Thay đổi trạng thái</label>
          <Select
            value={status}
            onValueChange={(v) => onStatusChange(toOrderStatus(v))}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Chọn trạng thái" />
            </SelectTrigger>
            <SelectContent>
              {ORDER_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  <div className="flex items-center gap-2">
                    <div className={`size-2 rounded-full ${ORDER_STATUS_UI[s].color.replace("text-", "bg-")}`} />
                    {ORDER_STATUS_UI[s].label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2 border-t">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Đóng
          </Button>
          <Button
            onClick={handleUpdate}
            disabled={updating || status === order.status}
            className="flex-1 bg-green-600 hover:bg-green-700"
          >
            {updating ? "Đang cập nhật..." : "Cập nhật trạng thái"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus>("pending");
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const response = await orderService.getAll({
        page,
        search: searchTerm || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      });
      setOrders(response.data.data ?? []);
      setTotalPages(response.data.totalPages ?? 1);
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm, statusFilter]);

  useSocketClient({
    enabled: true,
    onNewOrder: () => {
      fetchOrders();
    },
    onOrderPaid: () => {
      fetchOrders();
    },
  });

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleStatusUpdate = async () => {
    if (!selectedOrder?._id) return;
    try {
      await orderService.updateStatus(selectedOrder._id, { status: selectedStatus });
      setOrders((prev) =>
        prev.map((o) =>
          o._id === selectedOrder._id
            ? ({ ...o, status: selectedStatus } as Order)
            : o
        )
      );
      setSelectedOrder((prev) =>
        prev ? ({ ...prev, status: selectedStatus } as Order) : prev
      );
    } catch (error) {
      console.error("Failed to update order status:", error);
    }
  };

  const formatVND = (n: number) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n);

  return (
    <div className="flex flex-1 flex-col gap-4 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Đơn hàng</h1>
          <p className="text-muted-foreground">Quản lý đơn hàng của khách hàng</p>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={(v) => {
            setSearchTerm(v);
            setPage(1);
          }}
          placeholder="Tìm kiếm đơn hàng..."
          className="max-w-sm"
        />
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Lọc theo trạng thái" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                <div className="flex items-center gap-2">
                  <div className={`size-2 rounded-full ${ORDER_STATUS_UI[s].color.replace("text-", "bg-")}`} />
                  {ORDER_STATUS_UI[s].label}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="font-semibold">Khách hàng</TableHead>
              <TableHead className="font-semibold text-center">Sản phẩm</TableHead>
              <TableHead className="font-semibold text-right">Tổng tiền</TableHead>
              <TableHead className="font-semibold">Trạng thái</TableHead>
              <TableHead className="font-semibold text-center">Ngày đặt</TableHead>
              <TableHead className="font-semibold text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-20 mx-auto" /></TableCell>
                </TableRow>
              ))
            ) : orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <EmptyState
                    title="Không có đơn hàng nào"
                    description="Đơn hàng sẽ xuất hiện tại đây khi có khách đặt hàng"
                    icon={<Package className="h-10 w-10 text-muted-foreground" />}
                  />
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => {
                const userName =
                  typeof order.userId === "string"
                    ? order.userId
                    : order.userId?.name ?? "Khách hàng";
                const orderDate = order.createdAt
                  ? new Date(order.createdAt).toLocaleDateString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                    })
                  : "";
                return (
                  <TableRow
                    key={order._id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => {
                      setSelectedOrder(order);
                      setSelectedStatus(toOrderStatus(order.status));
                    }}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="size-8 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                          <User className="size-4 text-green-600 dark:text-green-400" />
                        </div>
                        <span className="font-medium">{userName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className="font-medium">
                        {order.items.length} sp
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatVND(order.total ?? 0)}
                    </TableCell>
                    <TableCell>
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="text-center text-sm text-muted-foreground">
                      {orderDate}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button variant="ghost" size="sm" className="gap-1">
                        Xem <ChevronRight className="size-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {!loading && orders.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Hiển thị {orders.length} đơn hàng — Trang {page}/{totalPages}
          </p>
          <PaginationControls
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Order Detail Modal */}
      <Dialog
        open={!!selectedOrder}
        onOpenChange={(open) => !open && setSelectedOrder(null)}
      >
        <DialogContent className="max-w-2xl">
          {selectedOrder && (
            <OrderDetailModal
              order={selectedOrder}
              status={selectedStatus}
              onStatusChange={setSelectedStatus}
              onUpdate={handleStatusUpdate}
              onClose={() => setSelectedOrder(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
