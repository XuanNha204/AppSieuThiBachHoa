"use client";

import { useState, useCallback, useEffect } from "react";
import { apiClient } from "@/lib/axios";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  Legend,
  LineChart,
  Line,
} from "recharts";
import {
  Sparkles,
  TrendingUp,
  Package,
  ShoppingCart,
  Users,
  AlertTriangle,
  Lightbulb,
  Zap,
  RefreshCw,
  TrendingDown,
} from "lucide-react";
import { getCategoryLabel } from "@/constants/product-categories";

const CATEGORY_COLORS = [
  "#22c55e", "#f59e0b", "#3b82f6", "#14b8a6",
  "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4",
];

const CHART_COLORS = ["#22c55e", "#f59e0b", "#3b82f6", "#14b8a6", "#ef4444"];

export default function AIAnalyticsPage() {
  const [tab, setTab] = useState<"overview" | "inventory" | "customers" | "prediction">("overview");
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // ─── Overview Data ─────────────────────────────────────────────────────────
  const [overviewData, setOverviewData] = useState<{
    todayRevenue: number;
    weekRevenue: number;
    monthRevenue: number;
    todayOrders: number;
    weekOrders: number;
    totalUsers: number;
    totalProducts: number;
    avgOrderValue: number;
    topCategories: Array<{ category: string; revenue: number; growth: number; growthWeek: number; growthToday: number }>;
    revenueByDay: Array<{ date: string; revenue: number }>;
    insights: string;
    _debug?: any;
  } | null>(null);

  // ─── Inventory Data ─────────────────────────────────────────────────────────
  const [inventoryData, setInventoryData] = useState<{
    totalProducts: number;
    outOfStock: number;
    lowStock: number;
    outOfStockProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
    lowStockProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
    insights: string[];
    restockRecommendations: Array<{ name: string; quantity: number; reason: string }>;
  } | null>(null);

  // ─── Customer Data ─────────────────────────────────────────────────────────
  const [customerData, setCustomerData] = useState<{
    totalCustomers: number;
    newCustomersToday: number;
    topProducts: Array<{ name: string; sold: number; revenue: number }>;
    peakHours: number[];
    avgOrderValue: number;
    insights: string[];
  } | null>(null);

  // ─── Prediction Data ───────────────────────────────────────────────────────
  const [predictionData, setPredictionData] = useState<{
    forecast: {
      smartForecast: {
        predictedRevenue: { min: number; max: number; avg: number; confidenceBand: number };
        confidenceScore: number;
        revenueTrend: 'up' | 'down' | 'stable';
        wmaForecast: number;
        ewmaForecast: number;
        seasonalityAdjusted: number;
        finalForecast: number;
        confidenceBand: number;
      };
      anomalies: Array<{ type: string; dayIndex: number; value: number; description: string; severity: string }>;
      seasonality: {
        seasonalityScore: number;
        todayMultiplier: number;
        hasWeekendBoost: boolean;
        hasMondayDip: boolean;
        insights: string[];
      };
      riskAnalysis: {
        inventoryRiskScore: number;
        businessRiskScore: number;
        totalRevenueAtRisk: number;
        alerts: Array<{ level: string; message: string; affectedProducts: number }>;
      };
      forecastExplanation: {
        summary: string;
        factors: Array<{ factor: string; impact: string; weight: string }>;
        warnings: string[];
        dataQuality: string;
        daysUsed: number;
        algorithm: string;
      };
      trendAnalysis: {
        combinedScore: number;
        weeklyDirection: string;
        weeklyClampedGrowthPct: number;
        weeklyStability: number;
        warnings: string[];
        insights: string[];
      };
      hotCategories: Array<{ category: string; reason: string; confidence: number }>;
      riskProducts: Array<{ productId: string; name: string; category: string; risk: string }>;
      recommendedActions: Array<{ priority: 'high' | 'medium' | 'low'; action: string; reason: string }>;
      trend7Days?: Array<{ date: string; revenue: number; dayName: string }>;
      topSelling?: Array<{ productId: string; name: string; category: string; sold: number; revenue: number }>;
    };
    businessInsights: Array<{ emoji: string; insight: string; category: string }>;
    promotionIdeas: Array<{ type: string; title: string; description: string; target: string }>;
    inventoryStrategy: Array<{ action: string; product: string; reason: string; urgency: string }>;
    marketingStrategy: string;
  } | null>(null);

  // ─── Fetch raw data (same as dashboard) ────────────────────────────────────
  const loadOverview = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      // Fetch ALL data in parallel - same source as dashboard
      const [ordersRes, productsRes, usersRes, aiRes] = await Promise.allSettled([
        apiClient.get("/admin/orders", { params: { page: 1, limit: 200 } }),
        apiClient.get("/admin/products", { params: { page: 1, limit: 500 } }),
        apiClient.get("/admin/users", { params: { page: 1, limit: 1 } }),
        apiClient.get("/ai-admin/analytics"),
      ]);

      const orders: any[] = ordersRes.status === "fulfilled" ? ordersRes.value?.data?.data ?? [] : [];
      const products: any[] = productsRes.status === "fulfilled" ? productsRes.value?.data?.data ?? [] : [];
      const totalUsers = usersRes.status === "fulfilled" ? (usersRes.value?.data?.total ?? 0) : 0;

      console.log(`[AI Analytics] Orders fetched: ${orders.length}`);
      console.log(`[AI Analytics] Products fetched: ${products.length}`);

      // Aggregate orders client-side (SAME LOGIC as dashboard)
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const weekStart = getStartOfWeek(now);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      // topCategories from backend with correct growth calculation
      const aiData = aiRes.status === "fulfilled" ? (aiRes.value?.data ?? aiRes.value ?? {}) : {};
      const topCategories: Array<{ category: string; revenue: number; growth: number; growthWeek: number; growthToday: number }> =
        Array.isArray(aiData.topCategories) ? aiData.topCategories : [];
      console.log(`[AI Analytics] topCategories from backend:`, topCategories);

      // Revenue orders: completed OR paid/shipping OR sepay payment.status=paid
      const revenueOrders = orders.filter((o) => {
        if (o.status === "completed") return true;
        if (o.status === "paid" || o.status === "shipping") return true;
        if (o.status === "pending" && o.payment?.status === "paid") return true;
        return false;
      });

      console.log(`[AI Analytics] Revenue orders: ${revenueOrders.length}`);
      console.log(`[AI Analytics] Order statuses:`, orders.reduce((acc: any, o) => { acc[o.status] = (acc[o.status] || 0) + 1; return acc; }, {}));

      const todayRevenue = revenueOrders
        .filter((o) => new Date(o.createdAt) >= todayStart)
        .reduce((sum, o) => sum + (o.total || 0), 0);

      const weekRevenue = revenueOrders
        .filter((o) => new Date(o.createdAt) >= weekStart)
        .reduce((sum, o) => sum + (o.total || 0), 0);

      const monthRevenue = revenueOrders.reduce((sum, o) => sum + (o.total || 0), 0);

      const todayOrders = revenueOrders.filter((o) => new Date(o.createdAt) >= todayStart).length;
      const weekOrders = revenueOrders.filter((o) => new Date(o.createdAt) >= weekStart).length;

      // Revenue by day (last 7 days)
      const revenueByDay: Array<{ date: string; revenue: number }> = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
        const dayRevenue = revenueOrders
          .filter((o) => {
            const t = new Date(o.createdAt);
            return t >= dayStart && t < dayEnd;
          })
          .reduce((sum, o) => sum + (o.total || 0), 0);
        revenueByDay.push({ date: `${d.getDate()}/${d.getMonth() + 1}`, revenue: dayRevenue });
      }

      const avgOrderValue = weekOrders > 0 ? Math.round(weekRevenue / weekOrders) : 0;
      const insights = aiData.insights ?? "";

      console.log(`[AI Analytics] Aggregated - todayRev=${todayRevenue}, weekRev=${weekRevenue}, monthRev=${monthRevenue}`);

      setOverviewData({
        todayRevenue,
        weekRevenue,
        monthRevenue,
        todayOrders,
        weekOrders,
        totalUsers,
        totalProducts: products.length,
        avgOrderValue,
        topCategories,
        revenueByDay,
        insights,
      });
    } catch (err: any) {
      console.error("[AI Analytics] Failed to load overview:", err);
      setFetchError(err?.message || "Không thể tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, []);

  // ─── Fetch Inventory ────────────────────────────────────────────────────────
  const loadInventory = useCallback(async () => {
    try {
      const [productsRes, aiRes] = await Promise.allSettled([
        apiClient.get("/admin/products", { params: { page: 1, limit: 500 } }),
        apiClient.get("/ai-admin/inventory"),
      ]);

      const products: any[] = productsRes.status === "fulfilled" ? productsRes.value?.data?.data ?? [] : [];

      const outOfStockProducts = products
        .filter((p) => (p.stock || 0) <= 0)
        .map((p) => ({ _id: p._id, name: p.name, category: p.category, stock: p.stock }));

      const lowStockProducts = products
        .filter((p) => (p.stock || 0) > 0 && (p.stock || 0) < 5)
        .map((p) => ({ _id: p._id, name: p.name, category: p.category, stock: p.stock }));

      // ResponseInterceptor wraps { success: true, data: { insights, restockRecommendations, ... } }
      const aiData = aiRes.status === "fulfilled" ? (aiRes.value?.data ?? aiRes.value ?? {}) : {};
      const aiInsights = Array.isArray(aiData.insights) ? aiData.insights : [];
      const aiRestock = Array.isArray(aiData.restockRecommendations) ? aiData.restockRecommendations : [];

      setInventoryData({
        totalProducts: products.length,
        outOfStock: outOfStockProducts.length,
        lowStock: lowStockProducts.length,
        outOfStockProducts,
        lowStockProducts,
        insights: aiInsights,
        restockRecommendations: aiRestock,
      });
    } catch (err) {
      console.error("[AI Analytics] Failed to load inventory:", err);
    }
  }, []);

  // ─── Fetch Customers ───────────────────────────────────────────────────────
  const loadCustomers = useCallback(async () => {
    try {
      const [ordersRes, usersRes, aiRes] = await Promise.allSettled([
        apiClient.get("/admin/orders", { params: { page: 1, limit: 200 } }),
        apiClient.get("/admin/users", { params: { page: 1, limit: 1 } }),
        apiClient.get("/ai-admin/customers"),
      ]);

      const orders: any[] = ordersRes.status === "fulfilled" ? ordersRes.value?.data?.data ?? [] : [];
      const totalCustomers = usersRes.status === "fulfilled" ? (usersRes.value?.data?.total ?? 0) : 0;

      // ResponseInterceptor wraps { success: true, data: { insights } }
      const aiCustomerData = aiRes.status === "fulfilled" ? (aiRes.value?.data ?? aiRes.value ?? {}) : {};
      const customerInsights = Array.isArray(aiCustomerData.insights) ? aiCustomerData.insights : [];

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const recentOrders = orders.filter((o) => {
        const t = new Date(o.createdAt);
        if (t < weekAgo) return false;
        if (o.status === "completed" || o.status === "paid" || o.status === "shipping") return true;
        if (o.status === "pending" && o.payment?.status === "paid") return true;
        return false;
      });

      const newCustomersToday = orders.filter((o) => {
        const t = new Date(o.createdAt);
        return t >= todayStart;
      });

      const productSold: Record<string, { name: string; sold: number; revenue: number }> = {};
      for (const order of recentOrders) {
        for (const item of order.items || []) {
          const pid = typeof item.productId === "object" ? item.productId?._id : item.productId;
          const pname = item.productId?.name || "Unknown";
          if (!productSold[pid]) productSold[pid] = { name: pname, sold: 0, revenue: 0 };
          productSold[pid].sold += item.quantity || 0;
          productSold[pid].revenue += item.total || 0;
        }
      }
      const topProducts = Object.values(productSold).sort((a, b) => b.sold - a.sold).slice(0, 5);

      const hourCounts: Record<number, number> = {};
      for (const order of recentOrders) {
        const hour = new Date(order.createdAt).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      }
      const peakHours = Object.entries(hourCounts).sort(([, a], [, b]) => b - a).slice(0, 3).map(([h]) => parseInt(h));

      const totalRevenue = recentOrders.reduce((sum, o) => sum + (o.total || 0), 0);
      const avgOrderValue = recentOrders.length > 0 ? Math.round(totalRevenue / recentOrders.length) : 0;

      const aiInsights = customerInsights;

      setCustomerData({
        totalCustomers,
        newCustomersToday: newCustomersToday.length,
        topProducts,
        peakHours,
        avgOrderValue,
        insights: aiInsights,
      });
    } catch (err) {
      console.error("[AI Analytics] Failed to load customers:", err);
    }
  }, []);

  // ─── Fetch Prediction ──────────────────────────────────────────────────────
  const loadPrediction = useCallback(async () => {
    try {
      const raw = await apiClient.get("/ai-admin/prediction");
      console.log("[AI Analytics] Raw response:", raw);

      // ResponseInterceptor wraps ALL endpoints as { success: true, data: { ... } }
      // apiClient.get already unwraps axios response, so raw = { success, data: { forecast, ... } }
      // We need to go one level deeper to get the actual prediction data
      const responseWrapper = raw as { success?: boolean; data?: any };
      const innerData = responseWrapper?.data;
      const data = innerData !== undefined && innerData?.forecast !== undefined
        ? innerData
        : raw;

      console.log("[AI Analytics] Unwrapped data keys:", data && typeof data === 'object' ? Object.keys(data) : "N/A");
      console.log("[AI Analytics] smartForecast:", data?.forecast?.smartForecast);
      console.log("[AI Analytics] predictedRevenue:", data?.forecast?.smartForecast?.predictedRevenue);
      console.log("[AI Analytics] WMA:", data?.forecast?.smartForecast?.wmaForecast);
      console.log("[AI Analytics] EWMA:", data?.forecast?.smartForecast?.ewmaForecast);
      console.log("[AI Analytics] Confidence:", data?.forecast?.smartForecast?.confidenceScore);
      console.log("[AI Analytics] trend:", data?.forecast?.smartForecast?.revenueTrend);
      console.log("[AI Analytics] anomalies:", data?.forecast?.anomalies);
      console.log("[AI Analytics] seasonality:", data?.forecast?.seasonality);
      console.log("[AI Analytics] riskAnalysis:", data?.forecast?.riskAnalysis);
      console.log("[AI Analytics] forecastExplanation:", data?.forecast?.forecastExplanation);
      console.log("[AI Analytics] riskAnalysis alerts:", data?.forecast?.riskAnalysis?.alerts);
      console.log("[AI Analytics] Charts trend7Days:", data?.forecast?.trend7Days);
      console.log("[AI Analytics] hotCategories:", data?.forecast?.hotCategories);
      console.log("[AI Analytics] topSelling:", data?.forecast?.topSelling);
      console.log("[AI Analytics] businessInsights:", data?.businessInsights);
      console.log("[AI Analytics] promotionIdeas:", data?.promotionIdeas);
      console.log("[AI Analytics] inventoryStrategy:", data?.inventoryStrategy);
      console.log("[AI Analytics] marketingStrategy:", data?.marketingStrategy);

      if (!data?.forecast?.smartForecast?.predictedRevenue) {
        console.warn("[AI Analytics] ⚠️ predictedRevenue is undefined! Data:", JSON.stringify(data?.forecast?.smartForecast, null, 2));
      }

      setPredictionData(data);
    } catch (err) {
      console.error("[AI Analytics] Failed to load prediction:", err);
      setPredictionData(null);
    }
  }, []);

  // ─── Load data on mount/tab change ─────────────────────────────────────────
  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === "inventory") loadInventory();
    if (tab === "customers") loadCustomers();
    if (tab === "prediction") loadPrediction();
  }, [tab, loadInventory, loadCustomers, loadPrediction]);

  // ─── Helpers ────────────────────────────────────────────────────────────────
  const formatVND = (n: unknown) => {
    const val = typeof n === "number" && !isNaN(n) ? n : 0;
    if (val === 0) return "0đ";
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(val).replace("₫", "đ");
  };

  const parseInsights = (insights: string | string[]): string[] => {
    if (Array.isArray(insights)) return insights;
    if (!insights) return [];
    return insights.split("\n").filter(Boolean).slice(0, 6);
  };

  const parseInventoryInsights = (data: any): string[] => {
    if (!data?.insights) return [];
    if (Array.isArray(data.insights)) return data.insights;
    return String(data.insights).split("\n").filter(Boolean);
  };

  const tabs = [
    { key: "overview" as const, label: "Tổng quan", icon: Sparkles },
    { key: "inventory" as const, label: "Kho hàng", icon: Package },
    { key: "customers" as const, label: "Khách hàng", icon: Users },
    { key: "prediction" as const, label: "Dự đoán", icon: TrendingUp },
  ];

  const refreshCurrentTab = () => {
    if (tab === "overview") loadOverview();
    else if (tab === "inventory") loadInventory();
    else if (tab === "customers") loadCustomers();
    else if (tab === "prediction") loadPrediction();
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Analytics</h1>
          <p className="text-muted-foreground">Phân tích thông minh bằng AI</p>
        </div>
        <button
          onClick={refreshCurrentTab}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <RefreshCw className="size-4" />
          Làm mới
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 border-b">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-green-600 text-green-700"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── Overview Tab ─────────────────────────────────────────────────── */}
      {tab === "overview" && (
        loading ? (
          <div className="space-y-4">
            <Skeleton className="h-48 w-full" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          </div>
        ) : fetchError ? (
          <Card className="border-red-200">
            <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
              <AlertTriangle className="size-12 text-red-400" />
              <div className="text-center">
                <p className="font-semibold text-red-600">Lỗi tải dữ liệu</p>
                <p className="text-sm text-muted-foreground mt-1">{fetchError}</p>
              </div>
              <button
                onClick={loadOverview}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm"
              >
                <RefreshCw className="size-4" />
                Thử lại
              </button>
            </CardContent>
          </Card>
        ) : overviewData ? (
          <div className="space-y-6">
            {/* AI Insights */}
            {parseInsights(overviewData.insights).length > 0 && (
              <Card className="border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-indigo-700 text-lg">
                    <Sparkles className="size-5" />
                    AI Insights — Phân tích tự động
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2 md:grid-cols-2">
                    {parseInsights(overviewData.insights).map((line, idx) => {
                      const emoji = line.match(/^[^\w\s]/)?.[0] || "💡";
                      const text = line.replace(/^[^\w\s]\s*/, "").trim();
                      return (
                        <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-white/70">
                          <span className="text-xl flex-shrink-0">{emoji}</span>
                          <p className="text-sm text-slate-700 leading-relaxed">{text}</p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Key Metrics */}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Doanh thu hôm nay", value: formatVND(overviewData.todayRevenue), icon: TrendingUp, color: "text-green-600 bg-green-50" },
                { label: "Doanh thu tuần", value: formatVND(overviewData.weekRevenue), icon: TrendingUp, color: "text-indigo-600 bg-indigo-50" },
                { label: "Doanh thu tháng", value: formatVND(overviewData.monthRevenue), icon: TrendingUp, color: "text-purple-600 bg-purple-50" },
                { label: "Giá trị đơn TB", value: formatVND(overviewData.avgOrderValue), icon: ShoppingCart, color: "text-orange-600 bg-orange-50" },
              ].map((m, i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className={`size-10 rounded-full flex items-center justify-center flex-shrink-0 ${m.color}`}>
                        <m.icon className="size-5" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">{m.label}</p>
                        <p className="font-bold text-base">{m.value}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Revenue Chart */}
            <div className="grid gap-6 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Doanh thu theo ngày</CardTitle>
                  <CardDescription>7 ngày gần nhất</CardDescription>
                </CardHeader>
                <CardContent>
                  {overviewData.revenueByDay.length === 0 ? (
                    <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">Chưa có dữ liệu doanh thu</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={overviewData.revenueByDay}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => { const n = Number(v); return isNaN(n) ? "0" : `${(n / 1000).toFixed(0)}k`; }} />
                        <Tooltip formatter={(v: number) => [formatVND(v), "Doanh thu"]} />
                        <Bar dataKey="revenue" fill="#22c55e" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top danh mục theo doanh thu</CardTitle>
                  <CardDescription>Tháng này</CardDescription>
                </CardHeader>
                <CardContent>
                  {overviewData.topCategories.length === 0 ? (
                    <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">Chưa có dữ liệu</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={overviewData.topCategories.map((c) => ({
                            ...c,
                            categoryLabel: getCategoryLabel(c.category),
                          }))}
                          cx="50%"
                          cy="50%"
                          outerRadius={90}
                          dataKey="revenue"
                          nameKey="categoryLabel"
                          label={({ categoryLabel, growth }) =>
                            `${categoryLabel} (${growth >= 0 ? "+" : ""}${growth}%)`
                          }
                        >
                          {overviewData.topCategories.map((_: any, i: number) => (
                            <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number, name: string, props: any) => {
                          const label = props.payload?.categoryLabel ?? name;
                          return [formatVND(v), label];
                        }} />
                        <Legend formatter={(value: string) => value} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null
      )}

      {/* ─── Inventory Tab ─────────────────────────────────────────────────── */}
      {tab === "inventory" && (
        inventoryData ? (
          <div className="space-y-6">
            {/* AI Recommendations */}
            {parseInventoryInsights(inventoryData).length > 0 && (
              <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-yellow-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-orange-700 text-lg">
                    <Lightbulb className="size-5" />
                    AI Khuyến nghị Kho hàng
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2 md:grid-cols-2">
                    {parseInventoryInsights(inventoryData).map((line: string, idx: number) => {
                      const emoji = line.match(/^[^\w\s]/)?.[0] || "💡";
                      const text = line.replace(/^[^\w\s]\s*/, "").trim();
                      return (
                        <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-white/70">
                          <span className="text-xl flex-shrink-0">{emoji}</span>
                          <p className="text-sm text-slate-700 leading-relaxed">{text}</p>
                        </div>
                      );
                    })}
                  </div>

                  {inventoryData.restockRecommendations?.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                        <Zap className="size-4 text-amber-600" />
                        Nên nhập hàng
                      </h4>
                      <div className="space-y-2">
                        {inventoryData.restockRecommendations.map((r: any, i: number) => (
                          <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white border border-orange-100">
                            <div>
                              <p className="font-medium text-sm">{r.name}</p>
                              <p className="text-xs text-muted-foreground">{r.reason}</p>
                            </div>
                            <span className="text-sm font-bold text-amber-600">+{r.quantity} cái</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Stock Overview */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="border-red-200">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-red-100 flex items-center justify-center">
                      <AlertTriangle className="size-5 text-red-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Hết hàng</p>
                      <p className="text-2xl font-bold text-red-600">{inventoryData.outOfStock}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-amber-200">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-amber-100 flex items-center justify-center">
                      <Package className="size-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Sắp hết (&lt;5)</p>
                      <p className="text-2xl font-bold text-amber-600">{inventoryData.lowStock}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-blue-100 flex items-center justify-center">
                      <Package className="size-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Tổng sản phẩm</p>
                      <p className="text-2xl font-bold">{inventoryData.totalProducts}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Out of Stock List */}
            {inventoryData.outOfStockProducts?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-red-600 flex items-center gap-2">
                    <AlertTriangle className="size-5" />
                    Sản phẩm hết hàng
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {inventoryData.outOfStockProducts.map((p: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-red-100 bg-red-50">
                        <div>
                          <p className="font-medium text-sm">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{getCategoryLabel(p.category)}</p>
                        </div>
                        <span className="text-sm font-bold text-red-600">Hết hàng</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Low Stock List */}
            {inventoryData.lowStockProducts?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-amber-600 flex items-center gap-2">
                    <Package className="size-5" />
                    Sản phẩm sắp hết
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {inventoryData.lowStockProducts.map((p: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-amber-100 bg-amber-50">
                        <div>
                          <p className="font-medium text-sm">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{getCategoryLabel(p.category)}</p>
                        </div>
                        <span className="text-sm font-bold text-amber-600">Còn {p.stock}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <Skeleton className="h-48 w-full" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        )
      )}

      {/* ─── Customers Tab ─────────────────────────────────────────────────── */}
      {tab === "customers" && (
        customerData ? (
          <div className="space-y-6">
            {/* AI Customer Insights */}
            {customerData.insights?.length > 0 && (
              <Card className="border-pink-200 bg-gradient-to-r from-pink-50 to-rose-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-pink-700 text-lg">
                    <Lightbulb className="size-5" />
                    AI Customer Insights
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2 md:grid-cols-2">
                    {customerData.insights.map((line: string, idx: number) => (
                      <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-white/70">
                        <span className="text-xl flex-shrink-0">💡</span>
                        <p className="text-sm text-slate-700 leading-relaxed">{line.replace(/^[💡🛒⏰📈🎯]\s*/, "").trim()}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Stats */}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Tổng khách hàng</p>
                  <p className="text-3xl font-bold">{customerData.totalCustomers}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Khách mới hôm nay</p>
                  <p className="text-3xl font-bold text-green-600">+{customerData.newCustomersToday}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Giá trị đơn TB</p>
                  <p className="text-2xl font-bold">{formatVND(customerData.avgOrderValue)}</p>
                </CardContent>
              </Card>
            </div>

            {/* Top Products */}
            {customerData.topProducts?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Top sản phẩm bán chạy</CardTitle>
                  <CardDescription>7 ngày gần nhất</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {customerData.topProducts.map((p: any, i: number) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-2xl font-bold text-muted-foreground w-6">{i + 1}</span>
                        <div className="flex-1">
                          <p className="font-medium text-sm">{p.name}</p>
                          <p className="text-xs text-muted-foreground">Đã bán: {p.sold} cái</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-sm">{formatVND(p.revenue)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Peak Hours */}
            {customerData.peakHours?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Giờ cao điểm mua hàng</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-3 flex-wrap">
                    {customerData.peakHours.map((hour: number, i: number) => (
                      <div key={i} className="px-4 py-2 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm">
                        {hour}:00
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <Skeleton className="h-48 w-full" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        )
      )}

      {/* ─── Prediction Tab ───────────────────────────────────────────────── */}
      {tab === "prediction" && (
        <div className="space-y-6">
          {/* SECTION 1: Revenue Forecast */}
          {predictionData ? (
            <>
              {/* Main forecast card */}
              <Card className="border-indigo-300 bg-gradient-to-br from-indigo-600 to-purple-700 text-white shadow-lg">
                <CardContent className="p-8">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="size-12 rounded-full bg-white/20 flex items-center justify-center">
                          <TrendingUp className="size-6 text-white" />
                        </div>
                        <div>
                          <p className="text-white/80 text-sm font-medium">Dự đoán doanh thu tuần tới</p>
                          <p className="text-4xl font-bold text-white">
                            {formatVND(predictionData.forecast?.smartForecast?.predictedRevenue?.min || 0)}
                            <span className="text-xl mx-1 text-white/60">—</span>
                            {formatVND(predictionData.forecast?.smartForecast?.predictedRevenue?.max || 0)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2 bg-white/20 rounded-full px-4 py-2">
                          <span className="text-white/80 text-sm">Độ tin cậy:</span>
                          <span className="font-bold text-white">{predictionData.forecast?.smartForecast?.confidenceScore || 0}%</span>
                        </div>
                        {predictionData.forecast?.smartForecast?.revenueTrend === 'up' && (
                          <div className="flex items-center gap-1 bg-green-500/30 rounded-full px-4 py-2">
                            <TrendingUp className="size-4 text-green-300" />
                            <span className="text-green-200 font-semibold text-sm">Xu hướng tăng</span>
                          </div>
                        )}
                        {predictionData.forecast?.smartForecast?.revenueTrend === 'down' && (
                          <div className="flex items-center gap-1 bg-red-500/30 rounded-full px-4 py-2">
                            <TrendingDown className="size-4 text-red-300" />
                            <span className="text-red-200 font-semibold text-sm">Xu hướng giảm</span>
                          </div>
                        )}
                        {predictionData.forecast?.smartForecast?.revenueTrend === 'stable' && (
                          <div className="flex items-center gap-1 bg-yellow-500/30 rounded-full px-4 py-2">
                            <TrendingUp className="size-4 text-yellow-300 rotate-45" />
                            <span className="text-yellow-200 font-semibold text-sm">Ổn định</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-white/60 text-xs mb-1">Trung bình dự kiến</p>
                      <p className="text-2xl font-bold text-white/90">{formatVND(predictionData.forecast?.smartForecast?.finalForecast || 0)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* SECTION 1b: Forecast Explainability + Confidence Gauge */}
              <div className="grid gap-6 xl:grid-cols-3">
                {/* Forecast Explanation Card */}
                <Card className="xl:col-span-2 border-slate-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-indigo-700">
                      <Sparkles className="size-5" />
                      Giải thích dự đoán
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                      {predictionData.forecast?.forecastExplanation?.summary || predictionData.forecast?.smartForecast?.revenueTrend === 'up'
                        ? 'Dự đoán doanh thu tuần tới tăng so với tuần này. Hệ thống sử dụng nhiều lớp phân tích để đưa ra dự đoán.'
                        : predictionData.forecast?.smartForecast?.revenueTrend === 'down'
                        ? 'Dự đoán doanh thu tuần tới giảm. Cần hành động kích cầu.'
                        : 'Dự đoán doanh thu tuần tới ổn định. Duy trì chiến lược hiện tại.'}
                    </p>
                    {/* Key factors */}
                    {predictionData.forecast?.forecastExplanation?.factors?.length > 0 && (
                      <div className="space-y-2">
                        {predictionData.forecast.forecastExplanation.factors.map((f: any, i: number) => (
                          <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-slate-50">
                            <span className={`size-2 rounded-full flex-shrink-0 ${
                              f.impact === 'positive' ? 'bg-green-500' : f.impact === 'negative' ? 'bg-red-500' : 'bg-slate-400'
                            }`} />
                            <span className="text-sm text-slate-700 flex-1">{f.factor}</span>
                            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">{f.weight}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Warnings */}
                    {predictionData.forecast?.forecastExplanation?.warnings?.length > 0 && (
                      <div className="mt-3 space-y-1">
                        {predictionData.forecast.forecastExplanation.warnings.map((w: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 p-2 rounded bg-amber-50 border border-amber-200">
                            <AlertTriangle className="size-4 text-amber-600 flex-shrink-0 mt-0.5" />
                            <span className="text-xs text-amber-700">{w}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
                      <span>📊 Data quality: <strong className={predictionData.forecast?.forecastExplanation?.dataQuality === 'excellent' ? 'text-green-600' : predictionData.forecast?.forecastExplanation?.dataQuality === 'poor' ? 'text-red-600' : 'text-slate-600'}>{predictionData.forecast?.forecastExplanation?.dataQuality || 'unknown'}</strong></span>
                      <span>📅 Days used: <strong>{predictionData.forecast?.forecastExplanation?.daysUsed || 0}</strong></span>
                    </div>
                  </CardContent>
                </Card>

                {/* Confidence Gauge Card */}
                <Card className="border-slate-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-slate-700 text-base">
                      📏 Độ tin cậy
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {/* Circular gauge */}
                    <div className="flex justify-center mb-4">
                      <div className="relative size-24">
                        <svg className="size-24 -rotate-90" viewBox="0 0 36 36">
                          <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3" />
                          <circle
                            cx="18" cy="18" r="15.9" fill="none"
                            stroke={
                              (predictionData.forecast?.smartForecast?.confidenceScore || 0) >= 70 ? '#22c55e' :
                              (predictionData.forecast?.smartForecast?.confidenceScore || 0) >= 40 ? '#f59e0b' : '#ef4444'
                            }
                            strokeWidth="3"
                            strokeDasharray={`${predictionData.forecast?.smartForecast?.confidenceScore || 0}, 100`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl font-bold text-slate-800">{predictionData.forecast?.smartForecast?.confidenceScore || 0}%</span>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between"><span className="text-slate-500">WMA forecast</span><span className="font-semibold text-slate-700">{formatVND(predictionData.forecast?.smartForecast?.wmaForecast || 0)}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">EWMA forecast</span><span className="font-semibold text-slate-700">{formatVND(predictionData.forecast?.smartForecast?.ewmaForecast || 0)}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Seasonality adj</span><span className="font-semibold text-slate-700">{formatVND(predictionData.forecast?.smartForecast?.seasonalityAdjusted || 0)}</span></div>
                      <div className="border-t pt-2 flex justify-between"><span className="text-slate-500 font-medium">Final</span><span className="font-bold text-indigo-600">{formatVND(predictionData.forecast?.smartForecast?.finalForecast || 0)}</span></div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* SECTION 1c: Seasonality Insights */}
              {predictionData.forecast?.seasonality?.insights?.length > 0 && (
                <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-amber-700 text-base">
                      📅 Seasonality Insights
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {predictionData.forecast.seasonality.insights.map((ins: string, i: number) => (
                        <span key={i} className="bg-white/80 border border-amber-200 text-amber-700 px-3 py-1.5 rounded-full text-sm">
                          {ins}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* SECTION 1d: Anomaly Alerts */}
              {predictionData.forecast?.anomalies?.length > 0 && (
                <Card className="border-red-200 bg-gradient-to-r from-red-50 to-rose-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-red-700 text-base">
                      ⚠️ Anomaly Detection
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {predictionData.forecast.anomalies.map((a: any, i: number) => (
                        <div key={i} className={`flex items-start gap-3 p-2 rounded-lg ${a.severity === 'critical' ? 'bg-red-100 border border-red-200' : 'bg-white/80 border border-red-100'}`}>
                          <AlertTriangle className={`size-4 flex-shrink-0 mt-0.5 ${a.severity === 'critical' ? 'text-red-600' : 'text-amber-600'}`} />
                          <span className={`text-sm ${a.severity === 'critical' ? 'text-red-800' : 'text-amber-800'}`}>{a.description}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* SECTION 1e: Risk Analysis */}
              {predictionData.forecast?.riskAnalysis?.alerts?.length > 0 && (
                <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-red-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-orange-700 text-base">
                      🔴 Risk Analysis
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {/* Risk scores */}
                    <div className="grid gap-3 md:grid-cols-3 mb-4">
                      <div className="bg-white/80 rounded-lg p-3 border border-orange-100">
                        <p className="text-xs text-orange-600 mb-1">Inventory Risk</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                (predictionData.forecast?.riskAnalysis?.inventoryRiskScore || 0) > 60 ? 'bg-red-500' :
                                (predictionData.forecast?.riskAnalysis?.inventoryRiskScore || 0) > 30 ? 'bg-amber-500' : 'bg-green-500'
                              }`}
                              style={{ width: `${predictionData.forecast?.riskAnalysis?.inventoryRiskScore || 0}%` }}
                            />
                          </div>
                          <span className="text-sm font-bold text-slate-700 w-8 text-right">{predictionData.forecast?.riskAnalysis?.inventoryRiskScore || 0}</span>
                        </div>
                      </div>
                      <div className="bg-white/80 rounded-lg p-3 border border-orange-100">
                        <p className="text-xs text-orange-600 mb-1">Business Risk</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                (predictionData.forecast?.riskAnalysis?.businessRiskScore || 0) > 60 ? 'bg-red-500' :
                                (predictionData.forecast?.riskAnalysis?.businessRiskScore || 0) > 30 ? 'bg-amber-500' : 'bg-green-500'
                              }`}
                              style={{ width: `${predictionData.forecast?.riskAnalysis?.businessRiskScore || 0}%` }}
                            />
                          </div>
                          <span className="text-sm font-bold text-slate-700 w-8 text-right">{predictionData.forecast?.riskAnalysis?.businessRiskScore || 0}</span>
                        </div>
                      </div>
                      <div className="bg-white/80 rounded-lg p-3 border border-orange-100">
                        <p className="text-xs text-orange-600 mb-1">Revenue at Risk</p>
                        <p className="text-lg font-bold text-slate-800">{formatVND(predictionData.forecast?.riskAnalysis?.totalRevenueAtRisk || 0)}</p>
                      </div>
                    </div>
                    {/* Alerts */}
                    <div className="space-y-2">
                      {predictionData.forecast.riskAnalysis.alerts.map((alert: any, i: number) => (
                        <div key={i} className={`flex items-start gap-3 p-3 rounded-lg ${alert.level === 'critical' ? 'bg-red-100 border border-red-200' : alert.level === 'warning' ? 'bg-amber-50 border border-amber-200' : 'bg-blue-50 border border-blue-200'}`}>
                          <AlertTriangle className={`size-4 flex-shrink-0 mt-0.5 ${alert.level === 'critical' ? 'text-red-600' : 'text-amber-600'}`} />
                          <div className="flex-1">
                            <span className={`text-sm ${alert.level === 'critical' ? 'text-red-800' : 'text-amber-800'}`}>{alert.message}</span>
                            {alert.affectedProducts > 0 && (
                              <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${alert.level === 'critical' ? 'bg-red-200 text-red-700' : 'bg-amber-200 text-amber-700'}`}>
                                {alert.affectedProducts} sản phẩm
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Revenue trend chart */}
              <div className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Xu hướng doanh thu 7 ngày</CardTitle>
                    <CardDescription>Doanh thu theo ngày</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={(predictionData.forecast as any)?.trend7Days || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: number) => [formatVND(v), "Doanh thu"]} />
                        <Bar dataKey="revenue" fill="#6366f1" radius={[4, 4, 0, 0]} name="Doanh thu" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Doanh số tuần này</CardTitle>
                    <CardDescription>Theo ngày</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <LineChart data={(predictionData.forecast as any)?.trend7Days || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: number) => [formatVND(v), "Doanh thu"]} />
                        <Line type="monotone" dataKey="revenue" stroke="#22c55e" strokeWidth={3} dot={{ fill: '#22c55e', r: 4 }} name="Doanh thu" />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* SECTION 2: AI Business Insights */}
              {predictionData.businessInsights && predictionData.businessInsights.length > 0 && (
                <Card className="border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-indigo-700">
                      <Sparkles className="size-5" />
                      AI Business Insights
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3 md:grid-cols-2">
                      {predictionData.businessInsights.map((insight: any, idx: number) => (
                        <div key={idx} className="flex items-start gap-3 p-4 rounded-xl bg-white/80 border border-indigo-100 shadow-sm hover:shadow-md transition-shadow">
                          <span className="text-2xl flex-shrink-0">{insight.emoji || '💡'}</span>
                          <p className="text-sm text-slate-700 leading-relaxed">{insight.insight}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* SECTION 3: Hot Categories + Product Performance */}
              <div className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Zap className="size-5 text-amber-500" />
                      Danh mục hot tuần tới
                    </CardTitle>
                    <CardDescription>Dự đoán dựa trên dữ liệu</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {(predictionData.forecast as any)?.hotCategories?.length > 0 ? (
                      <div className="space-y-3">
                        {(predictionData.forecast as any).hotCategories.map((cat: any, i: number) => {
                          const displayCategory = getCategoryLabel(cat.category);
                          const isUnknown = displayCategory === cat.category || !cat.category;
                          if (isUnknown) return null;
                          return (
                          <div key={i} className="flex items-center gap-4 p-3 rounded-lg bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-100">
                            <span className="text-2xl">{['🔥', '⭐', '💥', '🚀', '📈'][i % 5]}</span>
                            <div className="flex-1">
                              <p className="font-semibold text-sm">{displayCategory}</p>
                              <p className="text-xs text-muted-foreground">{cat.reason}</p>
                            </div>
                            <div className="text-right">
                              <span className="text-xs text-muted-foreground">Độ tin</span>
                              <p className="text-sm font-bold text-amber-600">{cat.confidence || 0}%</p>
                            </div>
                          </div>
                          );
                        })}
                        {(predictionData.forecast as any).hotCategories.filter((c: any) => getCategoryLabel(c.category) !== c.category && c.category).length === 0 && (
                          <p className="text-sm text-muted-foreground text-center py-4">Chưa có đủ dữ liệu để phân tích danh mục</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-8">Chưa có đủ dữ liệu để phân tích</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="size-5 text-green-500" />
                      Top sản phẩm bán chạy
                    </CardTitle>
                    <CardDescription>Tuần này</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {(predictionData.forecast as any)?.topSelling?.length > 0 ? (
                      <div className="space-y-3">
                        {(predictionData.forecast as any).topSelling.slice(0, 5).map((p: any, i: number) => {
                          // Filter out products with no valid name
                          if (!p.name || p.name === p.productId || p.name === 'Unknown') return null;
                          return (
                          <div key={i} className="flex items-center gap-3">
                            <span className="text-xl font-bold text-muted-foreground w-6">{i + 1}</span>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">{p.name}</p>
                              <p className="text-xs text-muted-foreground">{p.sold} cái đã bán</p>
                            </div>
                            <span className="text-sm font-bold text-green-600 flex-shrink-0">{formatVND(p.revenue)}</span>
                          </div>
                          );
                        })}
                        {(predictionData.forecast as any).topSelling.filter((p: any) => p.name && p.name !== p.productId && p.name !== 'Unknown').length === 0 && (
                          <p className="text-sm text-muted-foreground text-center py-4">Chưa có dữ liệu bán hàng</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu bán hàng</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* SECTION 4: Risk Alerts */}
              {(predictionData.forecast as any)?.riskProducts?.length > 0 && (
                <Card className="border-red-200 bg-gradient-to-r from-red-50 to-orange-50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-red-700">
                      <AlertTriangle className="size-5" />
                      Cảnh báo rủi ro ({((predictionData.forecast as any)?.riskProducts?.length || 0)})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-2 md:grid-cols-2">
                      {((predictionData.forecast as any).riskProducts as any[]).map((risk: any, i: number) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-white/80 border border-red-100">
                          <AlertTriangle className="size-4 text-red-500 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{risk.name}</p>
                            <p className="text-xs text-muted-foreground">{risk.category}</p>
                          </div>
                          <span className="text-xs font-semibold text-red-600 bg-red-100 px-2 py-1 rounded-full flex-shrink-0">{risk.risk}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* SECTION 5: Recommended Actions */}
              {(predictionData.forecast as any)?.recommendedActions?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Lightbulb className="size-5 text-yellow-500" />
                      Hành động khuyến nghị
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {((predictionData.forecast as any).recommendedActions as any[]).map((action: any, i: number) => (
                        <div key={i} className="flex items-start gap-3 p-4 rounded-lg border">
                          <span className={`size-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                            action.priority === 'high' ? 'bg-red-100 text-red-700' :
                            action.priority === 'medium' ? 'bg-amber-100 text-amber-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {i + 1}
                          </span>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-semibold text-sm">{action.action}</p>
                              <span className={`text-xs px-2 py-0.5 rounded-full ${
                                action.priority === 'high' ? 'bg-red-100 text-red-700' :
                                action.priority === 'medium' ? 'bg-amber-100 text-amber-700' :
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {action.priority === 'high' ? 'Ưu tiên cao' : action.priority === 'medium' ? 'Trung bình' : 'Thấp'}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">{action.reason}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* SECTION 6: Promotion Ideas */}
              {predictionData.promotionIdeas && predictionData.promotionIdeas.length > 0 && (
                <Card className="border-green-200 bg-gradient-to-r from-green-50 to-emerald-50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-green-700">
                      <Sparkles className="size-5" />
                      Ý tưởng khuyến mãi
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {predictionData.promotionIdeas.map((promo: any, i: number) => (
                        <div key={i} className="flex items-start gap-3 p-4 rounded-xl bg-white/80 border border-green-100 shadow-sm">
                          <span className="text-2xl flex-shrink-0">{['🎁', '🏷️', '💰', '⚡'][i % 4]}</span>
                          <div>
                            <p className="font-semibold text-sm">{promo.title}</p>
                            <p className="text-xs text-muted-foreground mt-1">{promo.description}</p>
                            <span className="inline-block mt-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{promo.target}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Marketing Strategy */}
              {predictionData.marketingStrategy && (
                <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-blue-700">
                      <TrendingUp className="size-5" />
                      Chiến lược Marketing tuần tới
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-700 leading-relaxed">{predictionData.marketingStrategy}</p>
                  </CardContent>
                </Card>
              )}

              {/* Inventory Strategy */}
              {predictionData.inventoryStrategy && predictionData.inventoryStrategy.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="size-5 text-purple-500" />
                      Chiến lược Quản lý Kho hàng
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {predictionData.inventoryStrategy.map((item: any, i: number) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                          <span className={`size-2 rounded-full flex-shrink-0 ${
                            item.action === 'restock' ? 'bg-red-500' :
                            item.action === 'discount' ? 'bg-amber-500' :
                            item.action === 'promote' ? 'bg-green-500' : 'bg-blue-500'
                          }`} />
                          <div className="flex-1">
                            <p className="text-sm font-medium">{item.product}</p>
                            <p className="text-xs text-muted-foreground">{item.reason}</p>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded-full ${
                            item.urgency === 'now' ? 'bg-red-100 text-red-700' :
                            item.urgency === 'soon' ? 'bg-amber-100 text-amber-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {item.urgency === 'now' ? 'Ngay' : item.urgency === 'soon' ? 'Sớm' : 'Sau'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <Skeleton className="h-40 w-full" />
              <div className="grid gap-4 md:grid-cols-2">
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-48 w-full" />
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function getStartOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.getFullYear(), d.getMonth(), diff, 0, 0, 0, 0);
}
