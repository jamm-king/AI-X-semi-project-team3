import { useEffect, useState } from "react";
import fetchDashboard from "../api/fetchDashboard";
import { getSummary } from "../utils/aggregateDashboard";
import { dayKey } from "../utils/inventory";

function getDefaultStartDate() {
  const start = new Date(dayKey(new Date()) + "T00:00:00");
  start.setDate(start.getDate() - 29);
  return start;
}

function getDefaultFilters() {
  return {
    productId: "",
    sellerId: "",
    buyerId: "",
    startDate: getDefaultStartDate(),
  };
}

export default function useDashboard() {
  const [filters, setFilters] = useState(getDefaultFilters);
  const { productId, buyerId, sellerId, startDate } = filters;
  const [result, setResult] = useState(null);
  const [retryCount, setRetry] = useState(0);
  const today = dayKey(new Date());
  const start = startDate.toLocaleDateString("sv-SE");
  const requestKey = [start, today, productId, buyerId, sellerId, retryCount].join("/");
  const loading = result?.key !== requestKey;
  const data = result?.data;

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboard({
      startDate: start,
      productId: productId || undefined,
      buyerId: buyerId || undefined,
      sellerId: sellerId || undefined,
    }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult((previous) => ({ key: requestKey, data: previous?.data, error: true }));
      });
    return () => controller.abort();
  }, [start, productId, buyerId, sellerId, requestKey]);

  function changeStartDate(date) {
    setFilters((prev) => ({ ...prev, startDate: date ?? getDefaultStartDate() }));
  }

  function resetFilters() {
    setFilters(getDefaultFilters());
  }

  function retry() {
    setRetry((prev) => prev + 1);
  }

  let summary;
  let errorMsg = "";
  if (!loading) {
    if (result.error) {
      errorMsg = "대시보드 데이터를 불러오지 못했습니다.";
    } else {
      try {
        summary = getSummary(data, start);
      } catch {
        errorMsg = "입출고 및 예측 데이터의 날짜와 수량을 확인하세요.";
      }
    }
  }

  return {
    filters,
    setFilters,
    changeStartDate,
    resetFilters,
    products: data?.productOptions ?? [],
    sellers: data?.sellers ?? [],
    buyers: data?.buyers ?? [],
    summary,
    loading,
    errorMsg,
    retry,
    today,
  };
}
