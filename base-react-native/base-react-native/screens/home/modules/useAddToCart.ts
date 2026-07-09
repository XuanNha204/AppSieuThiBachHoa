import { REQUEST_API, TCartsResponse, TProduct } from "@/utils/api/request";
import { useMutation, useQueryClient } from "@tanstack/react-query";

type Cart = TCartsResponse["data"];

export function useAddToCart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      product,
      quantity,
    }: {
      product: TProduct;
      quantity: number;
    }) => {
      return REQUEST_API.addProductToCart({
        productId: product._id,
        quantity,
      });
    },

    onMutate: async ({ product, quantity }) => {
      // ❗ stop refetch đang chạy
      await queryClient.cancelQueries({ queryKey: ["APP", "CARTS"] });

      // ✅ lấy cart hiện tại (object)
      const previousCart = queryClient.getQueryData<Cart>(["APP", "CARTS"]);

      // ✅ optimistic update đúng cấu trúc
      queryClient.setQueryData<Cart>(["APP", "CARTS"], (old) => {
        if (!old) return old;

        const items = old.items ?? [];
        const index = items.findIndex(
          (it) => it.productId?._id === product._id
        );

        let nextItems;

        if (index >= 0) {
          // tăng số lượng
          nextItems = [...items];
          nextItems[index] = {
            ...nextItems[index],
            quantity: nextItems[index].quantity + quantity,
          };
        } else {
          // thêm mới
          nextItems = [
            ...items,
            {
              _id: "temp-" + Date.now(),
              productId: product,
              quantity,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ];
        }

        return {
          ...old,
          items: nextItems,
        };
      });

      return { previousCart };
    },

    onError: (err, _vars, context) => {
      console.log("add to cart error:", err);

      // rollback
      if (context?.previousCart) {
        queryClient.setQueryData(["APP", "CARTS"], context.previousCart);
      }
    },

    onSettled: async () => {
      // sync lại cart
      await queryClient.invalidateQueries({ queryKey: ["APP", "CARTS"] });

      // 👉 cực quan trọng: sync lại PRODUCT để stock cập nhật
      await queryClient.invalidateQueries({ queryKey: ["APP", "PRODUCTS"] });
    },
  });
}
