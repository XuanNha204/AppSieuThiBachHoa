"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Sun, Moon, Monitor, Globe, Check } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Avoid hydration mismatch
  if (typeof window !== "undefined" && !mounted) {
    setMounted(true);
  }

  const themes = [
    { value: "light", label: "Sáng", icon: <Sun className="size-4" /> },
    { value: "dark", label: "Tối", icon: <Moon className="size-4" /> },
    { value: "system", label: "Hệ thống", icon: <Monitor className="size-4" /> },
  ] as const;

  return (
    <div className="flex flex-1 flex-col gap-6 p-6 max-w-3xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cài đặt</h1>
        <p className="text-muted-foreground">Quản lý cài đặt hệ thống</p>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Moon className="size-5" />
            Giao diện
          </CardTitle>
          <CardDescription>Thay đổi giao diện của bảng quản trị</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Theme selector */}
          <div>
            <p className="text-sm font-medium mb-3">Chế độ màu</p>
            <div className="flex gap-3">
              {themes.map((t) => (
                <button
                  key={t.value}
                  onClick={() => {
                    setTheme(t.value);
                    localStorage.setItem("admin_theme", t.value);
                    toast({
                      title: "Đã cập nhật giao diện",
                      description: `Đang sử dụng chế độ ${t.label.toLowerCase()}`,
                    });
                  }}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all hover:border-primary/50 ${
                    theme === t.value
                      ? "border-primary bg-primary/5 dark:bg-primary/10"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center justify-center size-10 rounded-lg bg-muted">
                    {t.icon}
                  </div>
                  <span className="text-sm font-medium">{t.label}</span>
                  {theme === t.value && (
                    <div className="absolute mt-[-200px]">
                      <Check className="size-4 text-primary" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-5" />
            Thông tin hệ thống
          </CardTitle>
          <CardDescription>Thông tin về hệ thống của bạn</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-sm text-muted-foreground">Tên ứng dụng</span>
            <span className="text-sm font-semibold">Chợ Nhà Mình</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-sm text-muted-foreground">Phiên bản</span>
            <span className="text-sm font-semibold">1.0.0</span>
          </div>
          <div className="flex justify-between items-center py-2">
            <span className="text-sm text-muted-foreground">Ngôn ngữ</span>
            <span className="text-sm font-semibold">Tiếng Việt</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
