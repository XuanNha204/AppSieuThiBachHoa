"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { X, Gift } from "lucide-react";
import { Promotion } from "@/lib/api-services";

export type PromotionFormData = Omit<Promotion, "_id" | "active">;

interface PromotionFormProps {
  promotion?: Promotion | null;
  onSubmit: (promotion: PromotionFormData) => void;
  onCancel: () => void;
}

export function PromotionForm({
  promotion,
  onSubmit,
  onCancel,
}: PromotionFormProps) {
  const [formData, setFormData] = useState<PromotionFormData>({
    code: promotion?.code || "",
    discountType: promotion?.discountType || "percent",
    discountValue: promotion?.discountValue || 0,
    quantity: promotion?.quantity || 0,
    startAt: promotion?.startAt || "",
    endAt: promotion?.endAt || "",
    userCondition:
      promotion?.userCondition ||
      "Áp dụng cho đơn hàng từ 100.000đ",
    minOrderAmount: promotion?.minOrderAmount ?? 100000,
    adminCondition: promotion?.adminCondition,
  });

  const isInactive = promotion?.active === false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isInactive) {
      const payload: PromotionFormData = {
        ...formData,
        startAt: formData.startAt
          ? new Date(formData.startAt as unknown as string).toISOString()
          : undefined,
        endAt: formData.endAt
          ? new Date(formData.endAt as unknown as string).toISOString()
          : undefined,
      };
      onSubmit(payload);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Gift className="size-5 text-green-600" />
                {promotion ? "Xem khuyến mãi" : "Tạo khuyến mãi mới"}
              </CardTitle>
              <CardDescription>
                {promotion
                  ? isInactive
                    ? "Khuyến mãi này không còn hoạt động và không thể cập nhật"
                    : "Cập nhật thông tin khuyến mãi"
                  : "Tạo mới một khuyến mãi"}
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={onCancel}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Promotion code */}
            <div className="space-y-2">
              <Label htmlFor="code">Mã khuyến mãi</Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, code: e.target.value }))
                }
                placeholder="Ví dụ: SUMMER2026"
                required
                disabled={isInactive}
                className="font-mono"
              />
            </div>

            {/* Discount type */}
            <div className="space-y-2">
              <Label htmlFor="discountType">Loại giảm giá</Label>
              <Select
                value={formData.discountType}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    discountType: value as Promotion["discountType"],
                  }))
                }
                disabled={isInactive}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Chọn loại giảm giá" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Phần trăm (%)</SelectItem>
                  <SelectItem value="fixed">Cố định (VNĐ)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Quantity */}
            <div className="space-y-2">
              <Label htmlFor="quantity">Số lượng mã</Label>
              <Input
                id="quantity"
                type="number"
                min={1}
                value={formData.quantity}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    quantity: Number(e.target.value),
                  }))
                }
                placeholder="Số lượng mã có thể sử dụng"
                required
                disabled={isInactive}
              />
            </div>

            {/* Discount value */}
            <div className="space-y-2">
              <Label htmlFor="discountValue">
                {formData.discountType === "percent"
                  ? "Phần trăm giảm (%)"
                  : "Số tiền giảm (VNĐ)"}
              </Label>
              <Input
                id="discountValue"
                type="number"
                min={0}
                max={formData.discountType === "percent" ? 100 : undefined}
                value={formData.discountValue}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    discountValue: Number(e.target.value),
                  }))
                }
                placeholder={
                  formData.discountType === "percent" ? "Ví dụ: 10" : "Ví dụ: 50000"
                }
                required
                disabled={isInactive}
              />
            </div>

            {/* Minimum order amount */}
            <div className="space-y-2">
              <Label htmlFor="minOrderAmount">Đơn hàng tối thiểu (VNĐ)</Label>
              <Input
                id="minOrderAmount"
                type="number"
                min={0}
                value={formData.minOrderAmount ?? 0}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    minOrderAmount: Number(e.target.value),
                  }))
                }
                placeholder="Ví dụ: 100000"
                disabled={isInactive}
              />
            </div>

            {/* Start Date */}
            <div className="space-y-2">
              <Label htmlFor="startAt">Ngày bắt đầu</Label>
              <Input
                id="startAt"
                type="date"
                value={
                  formData.startAt
                    ? String(formData.startAt).split("T")[0]
                    : ""
                }
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    startAt: e.target.value,
                  }))
                }
                disabled={isInactive}
              />
            </div>

            {/* End Date */}
            <div className="space-y-2">
              <Label htmlFor="endAt">Ngày kết thúc</Label>
              <Input
                id="endAt"
                type="date"
                value={
                  formData.endAt
                    ? String(formData.endAt).split("T")[0]
                    : ""
                }
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    endAt: e.target.value,
                  }))
                }
                disabled={isInactive}
              />
            </div>

            {/* Note */}
            <div className="space-y-2">
              <Label htmlFor="userCondition">Ghi chú / Điều kiện sử dụng</Label>
              <Textarea
                id="userCondition"
                rows={3}
                value={formData.userCondition || ""}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    userCondition: e.target.value,
                  }))
                }
                placeholder="Ví dụ: Áp dụng cho đơn hàng từ 100.000đ..."
                disabled={isInactive}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-2 border-t">
              <Button type="button" variant="outline" onClick={onCancel}>
                {isInactive ? "Đóng" : "Hủy"}
              </Button>
              {!isInactive && (
                <Button type="submit" className="bg-green-600 hover:bg-green-700">
                  {promotion ? "Cập nhật" : "Tạo mới"}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
