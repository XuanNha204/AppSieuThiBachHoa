import { REQUEST_API } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";

export function useAccount() {
  const query = useQuery({
    queryKey: ["APP", "ACCOUNT"],
    queryFn: REQUEST_API.getAccount,
    select: (data) => {
      const account = data.data;
      return { name: account.name, email: account.email };
    },
  });

  return query;
}
