// screens/checkout/modules/usePromotion.ts
import api from "@/utils/api/config-api";
import { TPromotion } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";

// Tách kết quả ra 2 nhóm để FE dùng
export type TPromotionGroups = {
  activePromotions: TPromotion[];
  expiredPromotions: TPromotion[];
};

export const splitPromotions = (
  promotions: TPromotion[] | undefined | null
): TPromotionGroups => {
  // Đảm bảo luôn là array
  const list: TPromotion[] = Array.isArray(promotions) ? promotions : [];
  const now = dayjs();

  const validPromotions = list.filter((p) => {
    const start = p.startAt ? dayjs(p.startAt) : null;

    // chỉ giữ voucher đang active và đã bắt đầu (nếu có startAt)
    if (!p.active) return false;
    if (start && start.isAfter(now)) return false;

    return true;
  });

  const activePromotions: TPromotion[] = [];
  const expiredPromotions: TPromotion[] = [];

  validPromotions.forEach((promo) => {
    const end = promo.endAt ? dayjs(promo.endAt) : null;

    const isExpired =
      (end && end.isBefore(now)) || (promo.quantity ?? 0) <= 0;

    if (isExpired) expiredPromotions.push(promo);
    else activePromotions.push(promo);
  });

  return { activePromotions, expiredPromotions };
};

export function usePromotion() {
  const query = useQuery<TPromotion[]>({
    queryKey: ["APP", "PROMOTION"],
    queryFn: async () => {
      // Call the account-scoped promotions endpoint.
      const res = await api.get("/users/promotions");

      // Log để debug (muốn thì giữ, không thì xoá)
      console.log("getUserPromotions raw res ~ ", JSON.stringify(res.data));

      // BE có thể trả:
      //  - trực tiếp là []  => res.data là array
      //  - hoặc { success, data: [] }
      const raw = Array.isArray(res.data)
        ? res.data
        : (res.data && (res.data.data ?? res.data.promotions)) ?? [];

      console.log("getUserPromotions parsed length ~ ", raw.length);

      return raw as TPromotion[];
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  const groups = splitPromotions(query.data);

  return {
    ...query,
    data: groups,
    activePromotions: groups.activePromotions,
    expiredPromotions: groups.expiredPromotions,
  };
}
