"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { X, Upload, Package, AlertCircle, Sparkles, RefreshCw } from "lucide-react";
import { getImageUrl, Product, uploadService, aiAdminService } from "@/lib/api-services";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PRODUCT_UNIT_SUGGESTIONS } from "@/constants/product-units";
import { PRODUCT_CATEGORIES } from "@/constants/product-categories";

interface ProductFormProps {
  product?: Product | null;
  onSubmit: (product: Omit<Product, "_id">) => void;
  onCancel: () => void;
}

interface FormErrors {
  name?: string;
  price?: string;
  stock?: string;
  unit?: string;
  category?: string;
  images?: string;
}

function validateForm(data: Omit<Product, "_id">): FormErrors {
  const errors: FormErrors = {};
  if (!data.name.trim()) {
    errors.name = "Tên sản phẩm là bắt buộc";
  } else if (data.name.trim().length < 2) {
    errors.name = "Tên sản phẩm phải có ít nhất 2 ký tự";
  }
  if (!data.price || data.price <= 0) {
    errors.price = "Giá phải lớn hơn 0";
  }
  if (data.stock === undefined || data.stock < 0) {
    errors.stock = "Tồn kho không được âm";
  }
  if (!data.category) {
    errors.category = "Vui lòng chọn danh mục";
  }
  return errors;
}

export function ProductForm({ product, onSubmit, onCancel }: ProductFormProps) {
  const [formData, setFormData] = useState<Omit<Product, "_id">>({
    name: product?.name || "",
    description: product?.description || "",
    price: product?.price || 0,
    stock: product?.stock ?? 0,
    category: product?.category || "",
    unit: product?.unit || "",
    images: product?.images || [],
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    description: string;
    tags: string[];
    suggestedCategory: string;
    comboSuggestions: string[];
  } | null>(null);

  const validateField = (field: string, value: unknown) => {
    const tempData = { ...formData, [field]: value };
    const tempErrors = validateForm(tempData);
    setErrors((prev) => ({ ...prev, [field]: tempErrors[field as keyof FormErrors] }));
  };

  const handleChange = (field: keyof Omit<Product, "_id">, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (touched[field]) {
      validateField(field, value);
    }
  };

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, formData[field as keyof Omit<Product, "_id">]);
  };

  const handleAIAssist = async () => {
    if (!formData.name.trim()) return;
    setAiLoading(true);
    try {
      const result = await aiAdminService.assistProduct({
        name: formData.name,
        category: formData.category,
        price: formData.price || undefined,
        unit: formData.unit,
        description: formData.description,
      });
      setAiSuggestion(result);
    } catch (err) {
      console.error("AI assist error:", err);
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiSuggestion = (field: "description" | "category") => {
    if (!aiSuggestion) return;
    if (field === "description" && aiSuggestion.description) {
      handleChange("description", aiSuggestion.description);
    }
    if (field === "category" && aiSuggestion.suggestedCategory) {
      handleChange("category", aiSuggestion.suggestedCategory);
    }
  };

  const handleImageUpload = async (file: File) => {
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const response = await uploadService.uploadFile(file, (progress) => {
        setUploadProgress(progress);
      });
      const imageUrl = response.data.path;
      setFormData((prev) => ({ ...prev, images: [...prev.images, imageUrl] }));
    } catch {
      setErrors((prev) => ({ ...prev, images: "Tải ảnh thất bại" }));
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageUpload(file);
  };

  const removeImage = (url: string) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((img) => img !== url),
    }));
    setErrors((prev) => {
      const { images: _, ...rest } = prev;
      return rest;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const allErrors = validateForm(formData);
    setErrors(allErrors);
    setTouched({ name: true, price: true, stock: true, category: true });
    if (Object.keys(allErrors).length > 0) return;
    onSubmit(formData);
  };

  const formatVND = (n: number) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n);

  const showError = (field: keyof FormErrors) => touched[field] && errors[field];

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[92vh] flex flex-col">
        <CardHeader className="flex-shrink-0 pb-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex aspect-square size-10 items-center justify-center rounded-xl bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400">
                <Package className="size-5" />
              </div>
              <div>
                <CardTitle>{product ? "Sửa sản phẩm" : "Thêm sản phẩm mới"}</CardTitle>
                <CardDescription>
                  {product ? "Cập nhật thông tin sản phẩm" : "Điền thông tin sản phẩm bên dưới"}
                </CardDescription>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={onCancel} className="size-8 p-0">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto pt-4">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Tên sản phẩm */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="name" className="text-sm font-medium">
                  Tên sản phẩm <span className="text-red-500">*</span>
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAIAssist}
                  disabled={aiLoading || !formData.name.trim()}
                  className="gap-1 h-7 text-xs border-indigo-200 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {aiLoading ? (
                    <RefreshCw className="size-3 animate-spin" />
                  ) : (
                    <Sparkles className="size-3" />
                  )}
                  AI Gợi ý
                </Button>
              </div>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleChange("name", e.target.value)}
                onBlur={() => handleBlur("name")}
                placeholder="Ví dụ: Rau xanh, Nước suối, Bánh mì..."
                maxLength={100}
                className={showError("name") ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
              {showError("name") && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="size-3" />
                  {errors.name}
                </p>
              )}
            </div>

            {/* AI Suggestion Panel */}
            {aiSuggestion && (
              <div className="border border-indigo-200 rounded-xl bg-gradient-to-r from-indigo-50 to-purple-50 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-indigo-600" />
                  <span className="text-sm font-semibold text-indigo-700">AI Gợi Ý</span>
                </div>

                {aiSuggestion.description && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Mô tả sản phẩm</p>
                    <div className="flex items-start gap-2">
                      <p className="text-sm text-slate-700 flex-1">{aiSuggestion.description}</p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => applyAiSuggestion("description")}
                        className="h-6 px-2 text-xs text-indigo-600 hover:bg-indigo-100 flex-shrink-0"
                      >
                        Áp dụng
                      </Button>
                    </div>
                  </div>
                )}

                {aiSuggestion.suggestedCategory && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Danh mục gợi ý</p>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-indigo-700">{aiSuggestion.suggestedCategory}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => applyAiSuggestion("category")}
                        className="h-6 px-2 text-xs text-indigo-600 hover:bg-indigo-100"
                      >
                        Áp dụng
                      </Button>
                    </div>
                  </div>
                )}

                {aiSuggestion.tags.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Tags SEO</p>
                    <div className="flex flex-wrap gap-1">
                      {aiSuggestion.tags.map((tag, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {aiSuggestion.comboSuggestions.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Combo bán kèm</p>
                    <div className="flex flex-wrap gap-1">
                      {aiSuggestion.comboSuggestions.map((combo, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                          {combo}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Đơn vị + Tồn kho (2 cột) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="unit" className="text-sm font-medium">
                  Đơn vị
                </Label>
                <Input
                  id="unit"
                  value={formData.unit}
                  onChange={(e) => handleChange("unit", e.target.value)}
                  placeholder="Ví dụ: Kg, Cái, Gói..."
                  maxLength={20}
                />
                <p className="text-xs text-muted-foreground">
                  Gợi ý: {PRODUCT_UNIT_SUGGESTIONS.slice(0, 7).join(", ")}
                </p>
                {formData.unit && formData.name && (
                  <p className="text-xs text-green-600 dark:text-green-400">
                    Hiển thị: {formData.name}/{formData.unit}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="stock" className="text-sm font-medium">
                  Số lượng tồn kho
                </Label>
                <Input
                  id="stock"
                  type="number"
                  min={0}
                  value={formData.stock}
                  onChange={(e) => handleChange("stock", Number(e.target.value))}
                  onBlur={() => handleBlur("stock")}
                  placeholder="0"
                  className={showError("stock") ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {showError("stock") && (
                  <p className="text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="size-3" />
                    {errors.stock}
                  </p>
                )}
              </div>
            </div>

            {/* Mô tả */}
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-sm font-medium">
                Mô tả sản phẩm
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleChange("description", e.target.value)}
                placeholder="Nhập mô tả chi tiết về sản phẩm..."
                rows={3}
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground text-right">
                {formData.description.length}/500
              </p>
            </div>

            {/* Giá tiền */}
            <div className="space-y-1.5">
              <Label htmlFor="price" className="text-sm font-medium">
                Giá tiền <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="price"
                  type="number"
                  min={1}
                  value={formData.price || ""}
                  onChange={(e) => handleChange("price", Number(e.target.value))}
                  onBlur={() => handleBlur("price")}
                  placeholder="0"
                  className={`pr-16 ${showError("price") ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none">
                  đ
                </span>
              </div>
              {showError("price") && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="size-3" />
                  {errors.price}
                </p>
              )}
              {formData.price > 0 && (
                <p className="text-xs text-green-600 dark:text-green-400 font-medium">
                  = {formatVND(formData.price)}
                </p>
              )}
            </div>

            {/* Danh mục */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">
                Danh mục <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.category || "placeholder"}
                onValueChange={(v) => handleChange("category", v === "placeholder" ? "" : v)}
              >
                <SelectTrigger className={`${!formData.category ? "text-muted-foreground" : ""} ${showError("category") ? "border-red-500" : ""}`}>
                  <SelectValue placeholder="Chọn danh mục" />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {showError("category") && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="size-3" />
                  {errors.category}
                </p>
              )}
            </div>

            {/* Hình ảnh */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Hình ảnh</Label>
              <div className="flex flex-wrap gap-3">
                {formData.images.map((img, idx) => (
                  <div key={idx} className="relative group">
                    <img
                      src={getImageUrl(img) || "/placeholder.svg"}
                      className="w-24 h-24 object-cover rounded-xl border shadow-sm"
                      alt={`Ảnh ${idx + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(img)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full size-6 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}

                <Input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="w-24 h-24 rounded-xl border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-green-500 hover:text-green-600 transition-colors disabled:opacity-50 cursor-pointer bg-muted/20"
                >
                  {isUploading ? (
                    <div className="flex flex-col items-center">
                      <div className="size-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-[10px]">{uploadProgress ?? 0}%</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="size-5" />
                      <span className="text-[10px] font-medium">Tải lên</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Hỗ trợ JPG, PNG, WEBP. Tối đa 5 ảnh.
              </p>
            </div>

            {/* Preview */}
            {(formData.name || formData.price > 0) && (
              <div className="rounded-xl border bg-muted/30 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Xem trước
                </p>
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-bold">{formData.name || "Tên sản phẩm"}</span>
                  {formData.unit && (
                    <span className="text-sm text-muted-foreground">/{formData.unit}</span>
                  )}
                </div>
                <p className="text-xl font-bold text-green-600 dark:text-green-400">
                  {formData.price > 0 ? formatVND(formData.price) : "Giá: —"}
                  {formData.unit && formData.price > 0 && (
                    <span className="text-sm font-normal text-muted-foreground">/{formData.unit}</span>
                  )}
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
                Hủy
              </Button>
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {product ? "Cập nhật sản phẩm" : "Thêm sản phẩm"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
