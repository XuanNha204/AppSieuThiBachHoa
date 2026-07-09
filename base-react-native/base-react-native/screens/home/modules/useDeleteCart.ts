import { REQUEST_API, TCartsResponse } from "@/utils/api/request";
import { useMutation, useQueryClient } from "@tanstack/react-query";

type Cart = TCartsResponse["data"];

export function useDeleteCart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productId }: { productId: string }) =>
      REQUEST_API.deleteCartItem(productId),

    onMutate: async ({ productId }) => {
      // ✅ hủy refetch đang chạy để khỏi “giật”
      await queryClient.cancelQueries({ queryKey: ["APP", "CARTS"] });

      // ✅ lấy cache hiện tại (cart object)
      const previousCart = queryClient.getQueryData<Cart>(["APP", "CARTS"]);

      // ✅ optimistic update: xoá item trong cart.items
      queryClient.setQueryData<Cart>(["APP", "CARTS"], (old) => {
        if (!old) return old;

        const nextItems = (old.items ?? []).filter(
          (it) => it.productId?._id !== productId
        );

        return { ...old, items: nextItems };
      });

      return { previousCart };
    },

    onError: (err, _vars, context) => {
      console.log("delete cart error:", err);

      // ✅ rollback
      if (context?.previousCart) {
        queryClient.setQueryData(["APP", "CARTS"], context.previousCart);
      }
    },

    onSettled: async () => {
      // ✅ luôn sync lại từ server cho chắc
      await queryClient.invalidateQueries({ queryKey: ["APP", "CARTS"] });

      // ✅ nếu bạn muốn stock ngoài Home cập nhật luôn
      await queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });
    },
  });
}
