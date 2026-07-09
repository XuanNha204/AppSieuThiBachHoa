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
import { promotionService, Promotion } from "@/lib/api-services";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { PromotionBadge } from "@/components/shared/status-badge";
import { PromotionForm } from "@/components/promotion-form";
import { toast } from "@/hooks/use-toast";
import { Edit, Trash2, Gift, Tag } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

function formatDiscount(promotion: Promotion): string {
  if (promotion.discountType === "percent") {
    return `Giảm ${promotion.discountValue}%`;
  }
  return `Giảm ${new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(promotion.discountValue)}`;
}

function isExpiringSoon(endAt: string | undefined): boolean {
  if (!endAt) return false;
  const end = new Date(endAt);
  const now = new Date();
  const diffMs = end.getTime() - now.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > 0 && diffDays <= 3;
}

function getEndDateLabel(endAt: string | undefined): { label: string; className: string } {
  if (!endAt) return { label: "Không giới hạn", className: "text-muted-foreground" };
  const end = new Date(endAt);
  const now = new Date();
  const diffMs = end.getTime() - now.getTime();
  if (diffMs < 0) return { label: "Đã hết hạn", className: "text-red-600 dark:text-red-400 font-medium" };
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 3) return { label: `Còn ${diffDays} ngày`, className: "text-orange-600 dark:text-orange-400 font-medium" };
  if (diffDays <= 7) return { label: `Còn ${diffDays} ngày`, className: "text-amber-600 dark:text-amber-400" };
  return {
    label: end.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }),
    className: "text-muted-foreground",
  };
}

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Promotion | null>(null);

  const fetchPromotions = useCallback(async () => {
    try {
      setLoading(true);
      const response = await promotionService.getAll({ page, search: searchTerm });
      setPromotions(response.data.data ?? []);
      setTotalPages(response.data.totalPages ?? 1);
    } catch (error) {
      console.error("Error fetching promotions:", error);
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm]);

  useEffect(() => {
    fetchPromotions();
  }, [fetchPromotions]);

  const handleAddPromotion = async (data: Omit<Promotion, "_id" | "active">) => {
    const result = await promotionService.create({ ...data, active: true } as Omit<Promotion, "_id">);
    setPromotions((prev) => [result.data, ...prev]);
    setIsFormOpen(false);
    toast({ title: "Tạo khuyến mãi thành công!" });
  };

  const handleEditPromotion = async (data: Omit<Promotion, "_id" | "active">) => {
    if (!editingPromotion?._id) return;
    await promotionService.update(editingPromotion._id, data);
    setPromotions((prev) =>
      prev.map((p) => (p._id === editingPromotion._id ? { ...p, ...data } : p))
    );
    setEditingPromotion(null);
    setIsFormOpen(false);
    toast({ title: "Cập nhật khuyến mãi thành công!" });
  };

  const handleDeletePromotion = async () => {
    if (!deleteTarget?._id) return;
    await promotionService.delete(deleteTarget._id);
    setPromotions((prev) => prev.filter((p) => p._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast({ title: "Xóa khuyến mãi thành công!" });
  };

  const formatVND = (n?: number) =>
    n
      ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n)
      : "—";

  return (
    <div className="flex flex-1 flex-col gap-4 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Khuyến mãi</h1>
          <p className="text-muted-foreground">Quản lý mã giảm giá và ưu đãi</p>
        </div>
        <Button
          onClick={() => {
            setEditingPromotion(null);
            setIsFormOpen(true);
          }}
          className="bg-green-600 hover:bg-green-700"
        >
          <Gift className="mr-2 h-4 w-4" />
          Thêm khuyến mãi
        </Button>
      </div>

      {/* Search */}
      <SearchInput
        value={searchTerm}
        onChange={(v) => {
          setSearchTerm(v);
          setPage(1);
        }}
        placeholder="Tìm kiếm mã khuyến mãi..."
        className="max-w-sm"
      />

      {/* Table */}
      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="font-semibold">Mã</TableHead>
              <TableHead className="font-semibold">Giảm giá</TableHead>
              <TableHead className="font-semibold text-right">Số lượng</TableHead>
              <TableHead className="font-semibold text-right">Đơn tối thiểu</TableHead>
              <TableHead className="font-semibold">Ngày kết thúc</TableHead>
              <TableHead className="font-semibold text-center">Trạng thái</TableHead>
              <TableHead className="font-semibold text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-20 mx-auto" /></TableCell>
                </TableRow>
              ))
            ) : promotions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12">
                  <EmptyState
                    title="Không có khuyến mãi nào"
                    description="Tạo khuyến mãi đầu tiên để thu hút khách hàng"
                    icon={<Gift className="h-12 w-12 text-muted-foreground" />}
                    action={{
                      label: "Tạo khuyến mãi đầu tiên",
                      onClick: () => {
                        setEditingPromotion(null);
                        setIsFormOpen(true);
                      },
                    }}
                  />
                </TableCell>
              </TableRow>
            ) : (
              promotions.map((p) => {
                const endDate = getEndDateLabel(p.endAt);
                return (
                  <TableRow key={p._id} className="hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Tag className="size-4 text-muted-foreground" />
                        <code className="rounded bg-muted px-2 py-0.5 text-sm font-mono font-semibold">
                          {p.code}
                        </code>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400 border-green-200 dark:border-green-800 font-semibold">
                        {formatDiscount(p)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">{p.quantity}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatVND(p.minOrderAmount)}
                    </TableCell>
                    <TableCell>
                      <span className={`text-sm ${endDate.className}`}>
                        {endDate.label}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <PromotionBadge
                        active={p.active ?? false}
                        isExpiringSoon={isExpiringSoon(p.endAt)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingPromotion(p);
                            setIsFormOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(p)}
                          className="hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {!loading && promotions.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {promotions.length} khuyến mãi — Trang {page}/{totalPages}
          </p>
          <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Form Modal */}
      {isFormOpen && (
        <PromotionForm
          promotion={editingPromotion}
          onSubmit={editingPromotion ? handleEditPromotion : handleAddPromotion}
          onCancel={() => {
            setIsFormOpen(false);
            setEditingPromotion(null);
          }}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa khuyến mãi"
        description={`Bạn có chắc chắn muốn xóa mã "${deleteTarget?.code}" không? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        onConfirm={handleDeletePromotion}
        variant="destructive"
      />
    </div>
  );
}
