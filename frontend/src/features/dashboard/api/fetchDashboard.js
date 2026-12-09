import { api } from "../../../api/axios";

export default async function fetchDashboard(filters, signal) {
  const { data } = await api.get("/dashboard", {
    params: filters,
    signal,
  });
  const result = data?.data ?? data;
  if (
    !result ||
    !["products", "productOptions", "buyers", "sellers", "inbounds", "outbounds",
      "stockMovements", "demands", "unavailableForecasts"].every((key) =>
      Array.isArray(result[key]),
    )
  ) {
    throw new Error("대시보드 응답 형식을 확인하세요.");
  }
  return result;
}
