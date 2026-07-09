"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { productService, Product } from "@/lib/api-services";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Warehouse,
  AlertTriangle,
  CheckCircle2,
  PackageX,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PRODUCT_CATEGORIES, getCategoryLabel } from "@/constants/product-categories";

function formatVND(n: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(n);
}

function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <Badge className="bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400 border-red-200 dark:border-red-800 font-semibold text-xs gap-1.5 px-2.5 py-1">
        <PackageX className="size-3.5" />
        Hết hàng
      </Badge>
    );
  }
  if (stock <= 5) {
    return (
      <Badge className="bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400 border-amber-200 dark:border-amber-800 font-semibold text-xs gap-1.5 px-2.5 py-1">
        <AlertTriangle className="size-3.5" />
        Sắp hết
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-50 text-green-600 dark:bg-green-950/30 dark:text-green-400 border-green-200 dark:border-green-800 font-semibold text-xs gap-1.5 px-2.5 py-1">
      <CheckCircle2 className="size-3.5" />
      Còn hàng
    </Badge>
  );
}

function getRowHighlight(stock: number): string {
  if (stock <= 0) return "bg-red-50/70 dark:bg-red-950/10 hover:bg-red-50 dark:hover:bg-red-950/15";
  if (stock <= 5) return "bg-amber-50/70 dark:bg-amber-950/10 hover:bg-amber-50 dark:hover:bg-amber-950/15";
  return "";
}

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stockDraft, setStockDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await productService.getAll({ page, limit: 20, search: searchTerm });
      const data: Product[] = res?.data?.data ?? [];
      setProducts(data);
      setTotalPages(res?.data?.totalPages ?? 1);

      const nextDraft: Record<string, string> = {};
      for (const p of data) {
        if (p._id) nextDraft[p._id] = String(p.stock ?? 0);
      }
      setStockDraft(nextDraft);
    } catch (e) {
      console.error("Error fetching products:", e);
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleUpdateStock = async (id?: string) => {
    if (!id) return;
    const v = stockDraft[id];
    const stock = Number(v);
    if (!Number.isFinite(stock) || stock < 0) {
      toast({ title: "Lỗi", description: "Tồn kho phải là số >= 0", variant: "destructive" });
      return;
    }
    try {
      setSavingId(id);
      await productService.setStock(id, { stock });
      setProducts((prev) =>
        prev.map((p) => (p._id === id ? { ...p, stock } : p))
      );
      toast({ title: "Cập nhật tồn kho thành công!" });
    } catch {
      toast({ title: "Lỗi", description: "Cập nhật tồn kho thất bại. Vui lòng thử lại.", variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Kho hàng</h1>
          <p className="text-muted-foreground">
            Quản lý số lượng tồn kho — {products.length} sản phẩm
          </p>
        </div>
      </div>

      <SearchInput
        value={searchTerm}
        onChange={(v) => {
          setSearchTerm(v);
          setPage(1);
        }}
        placeholder="Tìm kiếm tên sản phẩm..."
        className="max-w-sm"
      />

      <div className="rounded-2xl border overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60">
              <TableHead className="font-bold text-sm">Sản phẩm</TableHead>
              <TableHead className="font-bold text-sm">Danh mục</TableHead>
              <TableHead className="font-bold text-sm text-right">Giá</TableHead>
              <TableHead className="font-bold text-sm text-center">Trạng thái</TableHead>
              <TableHead className="font-bold text-sm text-center">Tồn kho</TableHead>
              <TableHead className="font-bold text-sm text-center">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-24 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-24 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-9 w-24 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-9 w-28 mx-auto" /></TableCell>
                </TableRow>
              ))
            ) : products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-16">
                  <EmptyState
                    title="Không tìm thấy sản phẩm nào"
                    icon={<Warehouse className="h-12 w-12 text-muted-foreground" />}
                  />
                </TableCell>
              </TableRow>
            ) : (
              products.map((p) => {
                const id = p._id;
                const currentStock = Number(p.stock ?? 0);
                const nameDisplay = p.unit ? `${p.name}/${p.unit}` : p.name;
                const rowHighlight = getRowHighlight(currentStock);

                return (
                  <TableRow key={id || p.name} className={rowHighlight}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-sm leading-tight">{nameDisplay}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-medium">
                        {getCategoryLabel(p.category)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-sm">
                      {formatVND(p.price)}
                    </TableCell>
                    <TableCell className="text-center">
                      <StockBadge stock={currentStock} />
                    </TableCell>
                    <TableCell>
                      <Input
                        className="w-28 mx-auto text-center font-semibold"
                        value={id ? stockDraft[id] ?? String(currentStock) : ""}
                        onChange={(e) => {
                          if (!id) return;
                          setStockDraft((prev) => ({ ...prev, [id]: e.target.value }));
                        }}
                        inputMode="numeric"
                        disabled={!id}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        onClick={() => handleUpdateStock(id)}
                        disabled={!id || savingId === id}
                        className="w-full bg-green-600 hover:bg-green-700"
                      >
                        {savingId === id ? "Đang lưu..." : "Cập nhật"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {!loading && products.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Hiển thị {products.length} sản phẩm — Trang {page}/{totalPages}
          </p>
          <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
