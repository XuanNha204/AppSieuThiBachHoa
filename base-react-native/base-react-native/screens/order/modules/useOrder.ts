// screens/order/modules/useOrder.ts
import { REQUEST_API } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";

export function useOrders() {
  return useQuery({
    queryKey: ["APP", "ORDERS"],
    queryFn: () => REQUEST_API.getOrders(),
    select: (res: any) => {
      // API có thể trả: { data: [...] } hoặc trả thẳng [...]
      if (!res) return [];
      if (Array.isArray(res)) return res;
      if (Array.isArray(res.data)) return res.data;
      return [];
    },
  });
}
