import { REQUEST_API } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";

export function useOrderById() {
  const { orderId } = useLocalSearchParams();
  const query = useQuery({
    queryKey: ["APP", "ORDERS", orderId],
    queryFn: () => REQUEST_API.getOrderById(orderId as string),
    select: (data) => data.data,
    enabled: !!orderId,
  });

  return query;
}
