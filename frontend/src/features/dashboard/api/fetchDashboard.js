import { api } from "../../../api/axios";

export default async function fetchDashboard(startDate, endDate, signal) {
  const { data } = await api.get("/dashboard", {
    params: { startDate, endDate },
    signal,
  });
  const result = data?.data ?? data;
  if (
    !result ||
    !["products", "inbounds", "outbounds"].every((key) =>
      Array.isArray(result[key]),
    )
  ) {
    throw new Error("대시보드 응답 형식을 확인하세요.");
  }
  return { ...result, demands: result.demands ?? [] };
}
