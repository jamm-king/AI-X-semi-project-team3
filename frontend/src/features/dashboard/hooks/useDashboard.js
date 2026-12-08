import { useEffect, useState } from "react";
import fetchDashboard from "../api/fetchDashboard";
import { getPartners, getSummary } from "../utils/aggregateDashboard";
import { dayKey } from "../utils/inventory";

const EMPTY_DATA = { products: [], inbounds: [], outbounds: [], demands: [] };

function getDefaultDates() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 29);
  return [start, today];
}

function getDefaultFilters() {
  return {
    productId: "",
    sellerId: "",
    buyerId: "",
    dateRange: getDefaultDates(),
  };
}

export default function useDashboard() {
  const [filters, setFilters] = useState(getDefaultFilters);
  const [startDate, endDate] = filters.dateRange;
  const [result, setResult] = useState(null);
  const [retryCount, setRetry] = useState(0);
  const today = dayKey(new Date());
  const start = startDate && endDate ? dayKey(startDate) : null;
  const end = endDate && dayKey(endDate);
  const requestKey = [start, today, retryCount].join("/");
  const loading = result?.key !== requestKey;
  const data = result?.data ?? EMPTY_DATA;
  const sellers = getPartners(data.inbounds, "seller");
  const buyers = getPartners(data.outbounds, "buyer");

  useEffect(() => {
    if (!start) return;
    const controller = new AbortController();
    fetchDashboard(start, today, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult({ key: requestKey, error: true });
      });
    return () => controller.abort();
  }, [start, today, requestKey]);

  function changeDateRange(dates) {
    const dateRange = dates[0] ? dates : getDefaultDates();
    setFilters((prev) => ({ ...prev, dateRange, sellerId: "", buyerId: "" }));
  }

  function resetFilters() {
    setFilters(getDefaultFilters());
  }

  function retry() {
    setRetry((prev) => prev + 1);
  }

  let summary;
  let errorMsg = "";
  if (start && !loading) {
    if (result.error) {
      errorMsg = "대시보드 데이터를 불러오지 못했습니다.";
    } else {
      try {
        summary = getSummary(data, filters, start, end, today);
      } catch {
        errorMsg = "입출고 및 예측 데이터의 날짜와 수량을 확인하세요.";
      }
    }
  }

  return {
    filters,
    setFilters,
    changeDateRange,
    resetFilters,
    products: data.products,
    sellers,
    buyers,
    summary,
    loading,
    errorMsg,
    retry,
    start,
    end,
  };
}
