import { REQUEST_API } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";

export function useAccount() {
  const query = useQuery({
    queryKey: ["APP", "ACCOUNT"],
    queryFn: REQUEST_API.getAccount,
    select: (data) => {
      const account = data.data;
      return {
        _id: account._id,
        name: account.name,
        email: account.email,
        phone: account.phone,
        avatar: account.avatar,
      };
    },
  });

  return query;
}
