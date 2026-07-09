"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { X } from "lucide-react";

interface User {
  _id?: string;
  name: string;
  email: string;
  password?: string;
  role: "admin" | "user";
}

interface UserFormProps {
  user?: User | null;
  onSubmit: (user: Omit<User, "_id"> & Partial<Pick<User, "password">>) => void;
  onCancel: () => void;
}

export function UserForm({ user, onSubmit, onCancel }: UserFormProps) {
  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    password: user ? undefined : "",
    role: user?.role || "user",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dataToSubmit = { ...formData };
    if (dataToSubmit.password === undefined) delete dataToSubmit.password;
    onSubmit(dataToSubmit);
  };

  return (
    <div className="py-2">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Họ và tên</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Nhập họ và tên"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="Nhập email"
            required
          />
        </div>

        {!user && (
          <div className="space-y-2">
            <Label htmlFor="password">Mật khẩu</Label>
            <Input
              id="password"
              type="password"
              value={formData.password || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Nhập mật khẩu"
              required
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="role">Vai trò</Label>
          <Select
            value={formData.role}
            onValueChange={(value: string) => setFormData((prev) => ({ ...prev, role: value as "admin" | "user" }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Chọn vai trò" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Quản trị</SelectItem>
              <SelectItem value="user">Khách hàng</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex justify-end space-x-3 pt-2 border-t">
          <Button type="button" variant="outline" onClick={onCancel}>
            Hủy
          </Button>
          <Button type="submit">
            {user ? "Cập nhật" : "Tạo mới"}
          </Button>
        </div>
      </form>
    </div>
  );
}
