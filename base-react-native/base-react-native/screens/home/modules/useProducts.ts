import { REQUEST_API, TProduct } from "@/utils/api/request";
import { useQuery } from "@tanstack/react-query";
import { CATEGORIES } from "@/constants/category";

/** 15 fixed category menu items */
export const defaultCategories = CATEGORIES.map((c) => ({
  key: c.value,
  title: c.label,
}));

const chunkArray = (array: TProduct[], size: number): TProduct[][] => {
  const result: TProduct[][] = [];
  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size));
  }
  return result;
};

/** Always render sections from CATEGORIES constants — never generate from products */
export function useProducts(search = "") {
  const query = useQuery({
    queryKey: ["APP", "PRODUCTS", { search }],
    queryFn: () => REQUEST_API.getProducts(search),
    staleTime: 0,
    gcTime: 1000 * 60 * 5,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  const items = query.data ?? [];

  // Iterate CATEGORIES first, then filter products into each section
  const data = CATEGORIES.map((cat) => {
    const catProducts = items.filter((p) => (p as any).category === cat.value);
    return {
      key: cat.value,
      title: cat.label,
      data: chunkArray(catProducts, 2),
    };
  });

  // Category list for search suggestion
  const categories = CATEGORIES.map((cat) => ({
    key: cat.value,
    title: cat.label,
  }));

  return { ...query, data, categories };
}
