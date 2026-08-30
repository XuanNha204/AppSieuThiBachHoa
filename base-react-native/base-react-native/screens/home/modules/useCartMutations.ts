import { REQUEST_API } from "@/utils/api/request";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useCartMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["APP", "CARTS"] });
    await queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });
  };

  const updateQty = useMutation({
    mutationFn: (payload: { productId: string; quantity: number }) =>
      REQUEST_API.updateCart(payload),
    onMutate: async ({ productId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: ["APP", "CARTS"] });
      const previousCart = queryClient.getQueryData<any>(["APP", "CARTS"]);

      queryClient.setQueryData<any>(["APP", "CARTS"], (old: any) => {
        if (!old) return old;
        const nextItems = (old.items ?? []).map((it: any) =>
          it.productId?._id === productId ? { ...it, quantity } : it
        );
        return { ...old, items: nextItems };
      });

      return { previousCart };
    },
    onError: (err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["APP", "CARTS"], context.previousCart);
      }
    },
    onSettled: invalidateAll,
  });

  const removeItem = useMutation({
    mutationFn: (productId: string) => REQUEST_API.deleteCartItem(productId),
    onMutate: async (productId) => {
      await queryClient.cancelQueries({ queryKey: ["APP", "CARTS"] });
      const previousCart = queryClient.getQueryData<any>(["APP", "CARTS"]);

      queryClient.setQueryData<any>(["APP", "CARTS"], (old: any) => {
        if (!old) return old;
        const nextItems = (old.items ?? []).filter((it: any) => it.productId?._id !== productId);
        return { ...old, items: nextItems };
      });

      return { previousCart };
    },
    onError: (err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["APP", "CARTS"], context.previousCart);
      }
    },
    onSettled: invalidateAll,
  });

  const clearCart = useMutation({
    mutationFn: REQUEST_API.clearCart,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["APP", "CARTS"] });
      const previousCart = queryClient.getQueryData<any>(["APP", "CARTS"]);

      queryClient.setQueryData<any>(["APP", "CARTS"], (old: any) =>
        old ? { ...old, items: [] } : old
      );

      return { previousCart };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["APP", "CARTS"], context.previousCart);
      }
    },
    onSettled: invalidateAll,
  });

  const checkout = useMutation({
    mutationFn: (payload: any) => REQUEST_API.checkout(payload),
    onSuccess: invalidateAll,
  });

  return { updateQty, removeItem, clearCart, checkout };
}
