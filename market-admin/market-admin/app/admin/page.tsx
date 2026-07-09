/**
 * Pure Real-time Admin Dashboard
 *
 * NO AI - NO LM Studio - NO analytics engine
 * Chỉ đọc dữ liệu thật từ MongoDB, hiển thị realtime.
 */

"use client";

import { useEffect, useState, useCallback } from "react";
import { useSocketClient } from "@/lib/socket";
import { apiClient } from "@/lib/axios";
import { DashboardCard, StatsCardGrid } from "@/components/shared/dashboard-card";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Order } from "@/lib/api-services";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { RefreshCw } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  paid: "#22c55e",
  shipping: "#3b82f6",
  completed: "#14b8a6",
  cancelled: "#ef4444",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xử lý",
  paid: "Đã thanh toán",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

// ─── Backend response shape ─────────────────────────────────────────────────────

interface DashboardSummary {
  revenue: {
    todayRevenue: number;
    weekRevenue: number;
    monthRevenue: number;
    todayOrders: number;
    weekOrders: number;
  };
  orders: {
    total: number;
    pending: number;
    paid: number;
    shipping: number;
    completed: number;
    cancelled: number;
  };
  totalUsers: number;
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  topProducts: Array<{ _id: string; name: string; sold: number; revenue: number }>;
  revenueByDay: Array<{ date: string; dayLabel: string; revenue: number }>;
  recentOrders: Order[];
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const token = JSON.parse(localStorage.getItem("admin_user") || "{}").token || "";
      const res = await apiClient.get("/admin/dashboard-summary", {
        headers: { Authorization: `Bearer ${token}` },
      });
      // Backend wraps response in { success, data }. Unwrap safely.
      const raw = (res as any);
      const data = raw?.data?.data ?? raw?.data ?? raw;
      setSummary(data);
      setLastUpdated(new Date());
      console.log(
        `[DASHBOARD_FETCH] ok | monthRevenue=${data?.revenue?.monthRevenue} ` +
          `weekRevenue=${data?.revenue?.weekRevenue} todayOrders=${data?.revenue?.todayOrders} ` +
          `weekOrders=${data?.revenue?.weekOrders}`,
      );
    } catch (err) {
      console.error("[DASHBOARD_FETCH] error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // ─── Socket subscriptions ──────────────────────────────────────────────────

  useSocketClient({
    enabled: true,
    onNewOrder: () => {
      console.log("[DASHBOARD_REALTIME_UPDATE] new_order event received");
      loadData();
    },
    onOrderPaid: () => {
      console.log("[DASHBOARD_REALTIME_UPDATE] order_paid event received");
      loadData();
    },
    onOrderUpdated: () => {
      console.log("[DASHBOARD_REALTIME_UPDATE] order_updated event received");
      loadData();
    },
    onInventoryUpdated: () => {
      console.log("[DASHBOARD_REALTIME_UPDATE] inventory_updated event received");
      loadData();
    },
  });

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const safeNum = (val: unknown, fallback = 0): number => {
    const n = Number(val);
    return isNaN(n) ? fallback : n;
  };

  const formatVND = (n: unknown) => {
    const val = safeNum(n);
    if (val === 0) return "0đ";
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0,
    }).format(val).replace("₫", "đ");
  };

  // ─── Derived data ─────────────────────────────────────────────────────────

  const revenueByDay = summary?.revenueByDay ?? [];
  const avgOrderValue =
    summary?.revenue.weekOrders > 0
      ? Math.round(summary.revenue.weekRevenue / summary.revenue.weekOrders)
      : 0;

  const orderStatusData = summary
    ? Object.entries(STATUS_LABELS).map(([key, label]) => ({
        name: label,
        value: summary.orders[key as keyof typeof summary.orders] as number ?? 0,
        color: STATUS_COLORS[key] ?? "#888",
      }))
    : [];

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tổng quan</h1>
          <p className="text-muted-foreground">
            Dữ liệu realtime — cập nhật tức thì khi có thay đổi
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-muted-foreground">
              Cập nhật {lastUpdated.toLocaleTimeString("vi-VN")}
            </span>
          )}
          <button
            onClick={loadData}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <RefreshCw className="size-4" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <StatsCardGrid>
        <DashboardCard
          loading={loading}
          title="Doanh thu tháng"
          value={formatVND(summary?.revenue?.monthRevenue)}
          description="Từ đơn completed / paid / shipping"
          icon={<span className="text-2xl">💰</span>}
        />
        <DashboardCard
          loading={loading}
          title="Doanh thu tuần"
          value={formatVND(summary?.revenue?.weekRevenue)}
          description="7 ngày gần nhất"
          icon={<span className="text-2xl">📈</span>}
        />
        <DashboardCard
          loading={loading}
          title="Đơn hàng tuần"
          value={summary?.revenue?.weekOrders ?? 0}
          description={`${summary?.revenue?.todayOrders ?? 0} đơn hôm nay`}
          icon={<span className="text-2xl">📦</span>}
        />
        <DashboardCard
          loading={loading}
          title="Giá trị đơn TB"
          value={formatVND(avgOrderValue)}
          description={`${summary?.orders?.total ?? 0} đơn tổng cộng`}
          icon={<span className="text-2xl">🧾</span>}
        />
      </StatsCardGrid>

      {/* Stats Cards Row 2 */}
      <StatsCardGrid>
        <DashboardCard
          loading={loading}
          title="Tổng người dùng"
          value={summary?.totalUsers ?? 0}
          description="Người dùng đã đăng ký"
          icon={<span className="text-2xl">👥</span>}
        />
        <DashboardCard
          loading={loading}
          title="Tổng sản phẩm"
          value={summary?.totalProducts ?? 0}
          description={`${summary?.lowStockCount ?? 0} sắp hết · ${summary?.outOfStockCount ?? 0} hết hàng`}
          icon={<span className="text-2xl">🏪</span>}
        />
        <DashboardCard
          loading={loading}
          title="Sắp hết hàng"
          value={summary?.lowStockCount ?? 0}
          description="Cần nhập thêm"
          icon={<span className="text-2xl">⚠️</span>}
        />
        <DashboardCard
          loading={loading}
          title="Hết hàng"
          value={summary?.outOfStockCount ?? 0}
          description="Hết stock"
          icon={<span className="text-2xl">🚫</span>}
        />
      </StatsCardGrid>

      {/* Charts Row */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Revenue Chart — 7 days */}
        <Card>
          <CardHeader>
            <CardTitle>Doanh thu 7 ngày gần nhất</CardTitle>
            <CardDescription>
              Revenue = completed + paid + shipping (dùng chung logic isRevenueOrder)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : revenueByDay.length === 0 ? (
              <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
                Chưa có dữ liệu doanh thu
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={revenueByDay}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="dayLabel" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                    tickFormatter={(v) => {
                      const n = Number(v);
                      return isNaN(n) ? "0" : `${(n / 1000).toFixed(0)}k`;
                    }}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatVND(value), "Doanh thu"]}
                    contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                    labelStyle={{ fontWeight: 600 }}
                  />
                  <Bar dataKey="revenue" fill="#22c55e" radius={[4, 4, 0, 0]} name="Doanh thu" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Order Status Pie */}
        <Card>
          <CardHeader>
            <CardTitle>Trạng thái đơn hàng</CardTitle>
            <CardDescription>Phân bố đơn hàng theo trạng thái</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : orderStatusData.every((d) => d.value === 0) ? (
              <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
                Chưa có đơn hàng nào
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="55%" height={250}>
                  <PieChart>
                    <Pie
                      data={orderStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {orderStatusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => [`${value} đơn`, ""]}
                      contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-col gap-2.5 flex-1">
                  {orderStatusData.map((entry) => (
                    <div key={entry.name} className="flex items-center gap-2">
                      <div
                        className="size-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-sm flex-1 truncate">{entry.name}</span>
                      <span className="text-sm font-semibold">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Products */}
      {(summary?.topProducts?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Sản phẩm bán chạy tuần này</CardTitle>
            <CardDescription>Theo doanh thu</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {summary?.topProducts.map((product, idx) => (
                <div key={product._id} className="flex items-center gap-4">
                  <span className="text-sm font-bold text-muted-foreground w-6">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{product.sold} đã bán</p>
                  </div>
                  <span className="text-sm font-semibold">{formatVND(product.revenue)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Orders */}
      <Card>
        <CardHeader>
          <CardTitle>Đơn hàng gần đây</CardTitle>
          <CardDescription>
            {summary?.recentOrders?.length ?? 0} đơn hàng gần nhất
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : !summary?.recentOrders?.length ? (
            <EmptyState
              title="Chưa có đơn hàng nào"
              description="Đơn hàng sẽ xuất hiện tại đây khi có khách đặt"
              className="py-12"
            />
          ) : (
            <div className="space-y-2">
              {summary.recentOrders.map((order) => {
                const userName =
                  typeof order.userId === "string"
                    ? order.userId
                    : (order.userId as any)?.name ?? "Khách hàng";
                return (
                  <div
                    key={order._id}
                    className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium truncate">{userName}</span>
                      <span className="text-xs text-muted-foreground">
                        {order.items?.length ?? 0} sản phẩm ·{" "}
                        {new Date(order.createdAt ?? Date.now()).toLocaleString("vi-VN")}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <span className="text-sm font-semibold">{formatVND(order.total ?? 0)}</span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
