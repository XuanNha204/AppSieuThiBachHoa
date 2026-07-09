"use client";

import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/constants/status";
import { ORDER_STATUS_UI } from "@/constants/status";
import type { ReactNode } from "react";

interface StatusBadgeProps {
  status: OrderStatus;
  className?: string;
}

export function OrderStatusBadge({ status, className }: StatusBadgeProps) {
  const config = ORDER_STATUS_UI[status];
  return (
    <Badge
      className={`${config.bgColor} ${config.color} border ${config.borderColor} font-medium text-xs ${className ?? ""}`}
      variant="outline"
    >
      {config.label}
    </Badge>
  );
}

interface StockBadgeProps {
  stock: number;
  className?: string;
}

export function StockBadge({ stock, className }: StockBadgeProps) {
  if (stock <= 0) {
    return (
      <Badge className="bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400 border-red-200 dark:border-red-800 font-medium text-xs" variant="outline">
        Hết hàng
      </Badge>
    );
  }
  if (stock <= 5) {
    return (
      <Badge className="bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400 border-amber-200 dark:border-amber-800 font-medium text-xs" variant="outline">
        Sắp hết
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-50 text-green-600 dark:bg-green-950/30 dark:text-green-400 border-green-200 dark:border-green-800 font-medium text-xs" variant="outline">
      Còn hàng
    </Badge>
  );
}

interface PromotionBadgeProps {
  active: boolean;
  className?: string;
  isExpiringSoon?: boolean;
}

export function PromotionBadge({ active, className, isExpiringSoon }: PromotionBadgeProps) {
  if (!active) {
    return (
      <Badge className="bg-gray-50 text-gray-500 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700 font-medium text-xs" variant="outline">
        Hết hạn
      </Badge>
    );
  }
  if (isExpiringSoon) {
    return (
      <Badge className="bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400 border-orange-200 dark:border-orange-800 font-medium text-xs" variant="outline">
        Sắp hết hạn
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-50 text-green-600 dark:bg-green-950/30 dark:text-green-400 border-green-200 dark:border-green-800 font-medium text-xs" variant="outline">
      Hoạt động
    </Badge>
  );
}

interface RoleBadgeProps {
  role: "admin" | "user";
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  if (role === "admin") {
    return (
      <Badge className="bg-violet-50 text-violet-600 dark:bg-violet-950/30 dark:text-violet-400 border-violet-200 dark:border-violet-800 font-medium text-xs" variant="outline">
        Quản trị
      </Badge>
    );
  }
  return (
    <Badge className="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700 font-medium text-xs" variant="outline">
      Khách hàng
    </Badge>
  );
}

interface GenericBadgeProps {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "destructive" | "outline";
  className?: string;
}

export function GenericBadge({ children, variant = "default", className }: GenericBadgeProps) {
  const variants: Record<string, string> = {
    default: "bg-primary text-primary-foreground",
    success: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    warning: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    destructive: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    outline: "bg-transparent border-current",
  };
  return (
    <Badge className={`${variants[variant]} ${className ?? ""}`} variant="outline">
      {children}
    </Badge>
  );
}
