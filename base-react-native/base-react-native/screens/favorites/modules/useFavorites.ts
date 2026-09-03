import { showToast } from "@/components/ui/Toast";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

export function useFavorites(userId?: string) {
  const queryClient = useQueryClient();
  const queryKey = ["APP", "FAVORITES", userId ?? "anonymous"] as const;
  const query = useQuery({
    queryKey,
    queryFn: REQUEST_API.getFavorites,
    enabled: !!userId,
    staleTime: 30_000,
  });
  const favorites = useMemo(() => query.data ?? [], [query.data]);
  const favoriteIds = useMemo(
    () => new Set(favorites.map((product) => product._id)),
    [favorites],
  );

  const mutation = useMutation({
    mutationFn: (product: TProduct) => REQUEST_API.toggleFavorite(product._id),
    onMutate: async (product) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TProduct[]>(queryKey) ?? [];
      const wasFavorite = previous.some((item) => item._id === product._id);
      queryClient.setQueryData<TProduct[]>(
        queryKey,
        wasFavorite
          ? previous.filter((item) => item._id !== product._id)
          : [product, ...previous],
      );
      return { previous, wasFavorite };
    },
    onSuccess: (_response, _product, context) => {
      showToast(
        context?.wasFavorite
          ? "Đã xóa khỏi yêu thích"
          : "Đã thêm vào yêu thích",
        "success",
      );
    },
    onError: (_error, _product, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      showToast("Không thể cập nhật yêu thích", "error");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["APP", "RECOMMENDATIONS"] });
    },
  });

  const isFavorite = useCallback(
    (productId: string) => favoriteIds.has(productId),
    [favoriteIds],
  );

  return {
    ...query,
    favorites,
    favoriteIds,
    isFavorite,
    toggleFavorite: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}
