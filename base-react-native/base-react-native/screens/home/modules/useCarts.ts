import { REQUEST_API } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";

export function useCarts() {
  const query = useQuery({
    queryKey: ["APP", "CARTS"],
    queryFn: REQUEST_API.getCarts,
    // select: (data) => data.items,
  });

  return query;
}
