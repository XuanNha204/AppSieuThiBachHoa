"use client";

import type * as React from "react";
import {
  Package,
  Settings,
  LogOut,
  User,
  ListOrdered,
  Gift,
  Warehouse,
  LayoutDashboard,
  ShoppingBag,
  Sparkles,
  BarChart3,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { toast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/axios";
import { useEffect, useState } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const navigationItems = [
  {
    title: "Tổng quan",
    titleEn: "Dashboard",
    url: "/admin",
    icon: LayoutDashboard,
    key: "dashboard",
  },
  {
    title: "Sản phẩm",
    titleEn: "Products",
    url: "/admin/products",
    icon: Package,
    key: "products",
  },
  {
    title: "Kho hàng",
    titleEn: "Inventory",
    url: "/admin/inventory",
    icon: Warehouse,
    key: "inventory",
  },
  {
    title: "Đơn hàng",
    titleEn: "Orders",
    url: "/admin/orders",
    icon: ListOrdered,
    key: "orders",
  },
  {
    title: "Khuyến mãi",
    titleEn: "Promotions",
    url: "/admin/promotions",
    icon: Gift,
    key: "promotions",
  },
  {
    title: "Người dùng",
    titleEn: "Users",
    url: "/admin/users",
    icon: User,
    key: "users",
  },
  {
    title: "AI Analytics",
    titleEn: "AI Analytics",
    url: "/admin/ai-analytics",
    icon: BarChart3,
    key: "ai-analytics",
  },
  {
    title: "AI Chatbot",
    titleEn: "AI Chatbot",
    url: "/admin/ai-chatbot",
    icon: Sparkles,
    key: "ai-chatbot",
  },
];

export function AdminSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [pendingOrderCount, setPendingOrderCount] = useState(0);

  const fetchPendingOrders = async () => {
    try {
      const response = await apiClient.get("/admin/orders", { params: { page: 1, limit: 1 } });
      const data = response?.data?.data ?? [];
      const count = data.filter((o: { status: string }) => o.status === "pending").length;
      setPendingOrderCount(count);
    } catch {
      // silent fail
    }
  };

  useEffect(() => {
    fetchPendingOrders();
    const interval = setInterval(fetchPendingOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast({ title: "Đăng xuất thành công", description: "Hẹn gặp lại!" });
    } catch {
      logout();
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const isActive = (url: string) => {
    if (url === "/admin") {
      return pathname === "/admin";
    }
    return pathname.startsWith(url);
  };

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <div className="flex aspect-square size-9 items-center justify-center rounded-xl bg-green-600 text-white shadow-sm">
                  <ShoppingBag className="size-5" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-bold text-base">Chợ Nhà Mình</span>
                  <span className="text-xs text-muted-foreground">Bảng Quản Trị</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-2">
            Điều hướng
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => {
                const active = isActive(item.url);
                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                      className="relative"
                    >
                      <Link href={item.url}>
                        <item.icon className="size-[18px]" />
                        <span className="font-medium">{item.title}</span>
                        {item.key === "orders" && pendingOrderCount > 0 && (
                          <Badge className="ml-auto bg-red-500 hover:bg-red-600 text-white text-[10px] h-5 min-w-[20px] px-1.5 justify-center">
                            {pendingOrderCount > 99 ? "99+" : pendingOrderCount}
                          </Badge>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-2">
            Hệ thống
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/admin/settings"} tooltip="Cài đặt">
                  <Link href="/admin/settings">
                    <Settings className="size-[18px]" />
                    <span className="font-medium">Cài đặt</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarRail />

      <SidebarFooter className="border-t p-3">
        {user && (
          <div className="flex items-center gap-3 px-1 py-2">
            <Avatar className="h-9 w-9 border shadow-sm">
              <AvatarFallback className="bg-green-100 text-green-700 text-xs font-bold">
                {getInitials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center size-8 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              title="Đăng xuất"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
