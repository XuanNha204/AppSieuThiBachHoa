import { REQUEST_API } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";

export function useRecommendations(userId?: string) {
  return useQuery({
    queryKey: ["APP", "RECOMMENDATIONS", userId ?? "anonymous"],
    queryFn: () => REQUEST_API.getRecommendations(200),
    enabled: !!userId,
    staleTime: 60_000,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });
}
