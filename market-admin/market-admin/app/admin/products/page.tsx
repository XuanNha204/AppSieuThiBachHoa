"use client";

import { useEffect, useState, useCallback, useRef, memo, Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { productService, Product } from "@/lib/api-services";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination";
import { StockBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ProductForm } from "@/components/product-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { getImageUrl } from "@/lib/api-services";
import { useSocketClient } from "@/lib/socket";
import { toast } from "@/hooks/use-toast";
import { PRODUCT_CATEGORIES, getCategoryLabel } from "@/constants/product-categories";
import {
  Plus,
  Upload,
  Edit,
  Trash2,
  Package,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

const CATEGORY_OPTIONS = [
  { key: "all", label: "Tất cả" },
  ...PRODUCT_CATEGORIES,
] as const;

function formatVND(n: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(n);
}

const ProductCard = memo(function ProductCard({
  product,
  onEdit,
  onDelete,
}: {
  product: Product;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [imageError, setImageError] = useState(false);

  const primaryImage = product.images?.[0];
  const resolvedSrc = primaryImage ? getImageUrl(primaryImage) : '';
  const hasValidSrc = !!resolvedSrc;
  const showImage = hasValidSrc && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [primaryImage]);

  const stock = Number(product.stock ?? 0);
  const nameDisplay = product.unit
    ? `${product.name}/${product.unit}`
    : product.name;

  return (
    <Card className="group hover:shadow-lg transition-all duration-200 hover:border-green-300 dark:hover:border-green-700 overflow-hidden flex flex-col">
      <div className="relative aspect-square bg-gradient-to-br from-muted to-muted/50 overflow-hidden flex-shrink-0">
        {showImage ? (
          <img
            src={resolvedSrc}
            alt={product.name}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20">
            <Package className="size-14 text-green-300 dark:text-green-700" />
            {!hasValidSrc && (
              <span className="text-xs text-green-400 dark:text-green-600 mt-2">Chưa có ảnh</span>
            )}
            {hasValidSrc && imageError && (
              <span className="text-xs text-red-400 dark:text-red-600 mt-2">Ảnh lỗi</span>
            )}
          </div>
        )}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onEdit}
            className="size-9 rounded-xl bg-white/95 dark:bg-black/80 backdrop-blur flex items-center justify-center shadow-lg hover:bg-white dark:hover:bg-black transition-colors ring-2 ring-transparent hover:ring-green-400"
          >
            <Edit className="size-4" />
          </button>
          <button
            onClick={onDelete}
            className="size-9 rounded-xl bg-white/95 dark:bg-black/80 backdrop-blur flex items-center justify-center shadow-lg hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 transition-colors ring-2 ring-transparent hover:ring-red-400"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
        <div className="absolute top-3 left-3 flex flex-col gap-1">
          {product.category ? (
            <Badge className="bg-white/95 dark:bg-black/80 backdrop-blur text-foreground shadow-sm text-xs font-medium px-2 py-0.5">
              {getCategoryLabel(product.category)}
            </Badge>
          ) : null}
          <StockBadge stock={stock} />
        </div>
      </div>

      <CardContent className="flex-1 flex flex-col justify-between p-4">
        <div>
          <h3
            className="font-bold text-base leading-tight line-clamp-1 mb-1"
            title={nameDisplay}
          >
            {nameDisplay}
          </h3>
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {product.description || "Không có mô tả"}
          </p>
        </div>

        <div className="flex items-end justify-between mt-3 pt-3 border-t">
          <div>
            <p className="text-xl font-extrabold text-green-600 dark:text-green-400 leading-none">
              {formatVND(product.price)}
            </p>
            {product.unit ? (
              <p className="text-xs text-muted-foreground mt-0.5">/{product.unit}</p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Tồn kho</p>
            <p className={`text-sm font-bold ${
              stock <= 0 ? "text-red-500" :
              stock <= 5 ? "text-amber-500" :
              "text-foreground"
            }`}>
              {stock.toLocaleString("vi-VN")}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isUploading, setIsUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await productService.getAll({ page, search: searchTerm });
      let data: Product[] = response.data.data ?? [];
      if (categoryFilter !== "all") {
        data = data.filter((p) => p.category === categoryFilter);
      }
      setProducts(data);
      setTotalPages(response.data.totalPages ?? 1);
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm, categoryFilter]);

  useSocketClient({
    enabled: true,
    onProductUpdate: () => fetchProducts(),
  });

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const result = await productService.uploadExcel(file);
      toast({
        title: "Nhập dữ liệu thành công!",
        description: result.message || "Đã import sản phẩm từ file Excel",
      });
      fetchProducts();
    } catch {
      toast({
        title: "Lỗi nhập dữ liệu",
        description: "Không thể import file Excel. Vui lòng kiểm tra định dạng file.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddProduct = async (productData: Omit<Product, "_id">) => {
    const result = await productService.create(productData);
    setProducts((prev) => [result.data, ...prev]);
    setIsFormOpen(false);
    toast({ title: "Thêm sản phẩm thành công!" });
  };

  const handleEditProduct = async (productData: Omit<Product, "_id">) => {
    if (!editingProduct?._id) return;
    const result = await productService.update(editingProduct._id, {
      ...productData,
      stock: editingProduct.stock ?? 0,
    });
    setProducts((prev) =>
      prev.map((p) => (p._id === editingProduct._id ? result.data : p))
    );
    setEditingProduct(null);
    setIsFormOpen(false);
    toast({ title: "Cập nhật sản phẩm thành công!" });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget?._id) return;
    await productService.delete(deleteTarget._id);
    setProducts((prev) => prev.filter((p) => p._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast({ title: "Xóa sản phẩm thành công!" });
  };

  const handleDeleteAll = async () => {
    await productService.deleteAll();
    setProducts([]);
    setDeleteAllOpen(false);
    toast({ title: "Đã xóa tất cả sản phẩm!" });
  };

  return (
    <div className="flex flex-1 flex-col gap-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sản phẩm</h1>
          <p className="text-muted-foreground">
            Quản lý danh mục sản phẩm — {products.length} sản phẩm
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileUpload}
          />
          <Button
            variant="outline"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? "Đang tải..." : "Nhập Excel"}
          </Button>
          <Button
            variant="outline"
            disabled={products.length === 0}
            onClick={() => setDeleteAllOpen(true)}
            className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950 disabled:text-red-300 disabled:hover:bg-transparent"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Xóa tất cả
          </Button>
          <Button
            onClick={() => {
              setEditingProduct(null);
              setIsFormOpen(true);
            }}
            className="bg-green-600 hover:bg-green-700"
          >
            <Plus className="mr-2 h-4 w-4" />
            Thêm sản phẩm
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <SearchInput
          value={searchTerm}
          onChange={(v) => {
            setSearchTerm(v);
            setPage(1);
          }}
          placeholder="Tìm kiếm tên sản phẩm..."
          className="max-w-xs"
        />
        <Select
          value={categoryFilter}
          onValueChange={(v) => {
            setCategoryFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Danh mục" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((cat) => (
              <SelectItem key={cat.key ?? cat.value} value={cat.key ?? cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-44 w-full rounded-none" />
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-6 w-1/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="Không có sản phẩm nào"
          description="Bắt đầu bằng cách thêm sản phẩm đầu tiên"
          icon={<Package className="h-14 w-14 text-muted-foreground" />}
          action={{
            label: "Thêm sản phẩm đầu tiên",
            onClick: () => {
              setEditingProduct(null);
              setIsFormOpen(true);
            },
          }}
        />
      ) : (
        <Fragment key="product-list-and-pagination">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {products.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onEdit={() => {
                  setEditingProduct(product);
                  setIsFormOpen(true);
                }}
                onDelete={() => setDeleteTarget(product)}
              />
            ))}
          </div>
          <div className="flex items-center justify-center">
            <PaginationControls
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
        </Fragment>
      )}

      {isFormOpen && (
        <ProductForm
          product={editingProduct}
          onSubmit={editingProduct ? handleEditProduct : handleAddProduct}
          onCancel={() => {
            setIsFormOpen(false);
            setEditingProduct(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa sản phẩm"
        description={`Bạn có chắc chắn muốn xóa sản phẩm "${deleteTarget?.name}" không? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        onConfirm={handleDeleteConfirm}
        variant="destructive"
      />

      <ConfirmDialog
        open={deleteAllOpen}
        onOpenChange={(open) => !open && setDeleteAllOpen(false)}
        title="Xóa tất cả sản phẩm"
        description={`Bạn có chắc chắn muốn xóa TẤT CẢ ${products.length} sản phẩm không? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa tất cả"
        cancelLabel="Hủy"
        onConfirm={handleDeleteAll}
        variant="destructive"
      />
    </div>
  );
}
