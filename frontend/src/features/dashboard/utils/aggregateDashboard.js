import {
  calculateStockHistory,
  dayKey,
  getInventoryRecommendations,
  sumQty,
} from "./inventory";

function groupHistory(history) {
  const count = Math.min(6, history.length);
  return Array.from({ length: count }, (_, index) => {
    const days = history.slice(
      Math.floor((index * history.length) / count),
      Math.floor(((index + 1) * history.length) / count),
    );
    const last = days.at(-1);
    return {
      label: days.length === 1 ? last.date : days[0].date + " ~ " + last.date,
      inbound: days.reduce((sum, day) => sum + day.inbound, 0),
      outbound: days.reduce((sum, day) => sum + day.outbound, 0),
      stock: last.stock,
    };
  });
}

export function getSummary(data, start) {
  const { products, inbounds, outbounds, stockMovements, demands } = data;
  const currentQty = sumQty(products);
  const stockDate = dayKey(data.actualEndDate);
  const history = calculateStockHistory({
    currentQty,
    inbounds: stockMovements.map(({ date, inbound }) => ({ date, qty: inbound })),
    outbounds: stockMovements.map(({ date, outbound }) => ({ date, qty: outbound })),
    startDate: start,
    endDate: stockDate,
    stockDate,
  });
  const days = new Map(history.map((day) => [day.date, day]));
  for (const day of history) {
    day.inbound = 0;
    day.outbound = 0;
  }
  for (const row of inbounds) {
    const day = days.get(dayKey(row.date));
    if (day) day.inbound += sumQty([row]);
  }
  for (const row of outbounds) {
    const day = days.get(dayKey(row.date));
    if (day) day.outbound += sumQty([row]);
  }
  const unavailableReasons = [...new Set(data.unavailableForecasts.map(({ reason }) => reason))];
  const forecastEmptyMessage = products.length === 0
    ? "선택한 조건에 맞는 상품이 없습니다."
    : unavailableReasons.length === 1
      ? unavailableReasons[0]
      : "현재 예측을 제공할 수 없습니다.";

  return {
    inbound: sumQty(inbounds),
    outbound: sumQty(outbounds),
    sales: sumQty(
      outbounds.filter((row) => ["SALE", "판매"].includes(row.type)),
    ),
    other: sumQty(
      outbounds.filter((row) => ["OTHER", "판매 외 출고"].includes(row.type)),
    ),
    stock: history.at(-1)?.stock ?? currentQty,
    stockDate,
    forecastWeekStart: dayKey(data.forecastWeekStart),
    forecastWeekEnd: dayKey(data.forecastWeekEnd),
    forecastEmptyMessage,
    bars: groupHistory(history),
    recommendations: getInventoryRecommendations(products, demands),
  };
}
