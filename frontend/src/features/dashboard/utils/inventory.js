const koreanDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
});

export function dayKey(value) {
  if (value instanceof Date) return koreanDate.format(value);
  if (typeof value !== "string") throw new TypeError("날짜가 필요합니다.");
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    return koreanDate.format(new Date(value));
  }
  const day = value.slice(0, 10);
  const date = new Date(day + "T00:00:00Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new RangeError("유효하지 않은 날짜입니다.");
  }
  return day;
}

function quantity(value) {
  const number =
    typeof value === "string" && value.trim() ? Number(value) : value;
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new RangeError("수량은 0 이상의 정수여야 합니다.");
  }
  return number;
}

export function sumQty(items) {
  return items.reduce((total, item) => total + quantity(item.qty), 0);
}

export function calculateStockHistory({
  currentQty,
  inbounds,
  outbounds,
  startDate,
  endDate,
  stockDate,
}) {
  const start = dayKey(startDate);
  const end = dayKey(endDate);
  const asOf = dayKey(stockDate);
  if (start > end || end > asOf) {
    throw new RangeError("조회 기간은 재고 기준일 이내여야 합니다.");
  }

  const daily = new Map();
  function accumulate(rows, field) {
    for (const row of rows) {
      const date = dayKey(row.date);
      if (date < start || date > asOf) continue;
      const totals = daily.get(date) ?? { inbound: 0, outbound: 0 };
      totals[field] += quantity(row.qty);
      daily.set(date, totals);
    }
  }
  accumulate(inbounds, "inbound");
  accumulate(outbounds, "outbound");

  let stock = quantity(currentQty);
  const history = [];
  const cursor = new Date(asOf);
  const firstDay = new Date(start);
  while (cursor >= firstDay) {
    const date = cursor.toISOString().slice(0, 10);
    const { inbound = 0, outbound = 0 } = daily.get(date) ?? {};
    if (date <= end) history.push({ date, inbound, outbound, stock });
    stock += outbound - inbound;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return history.reverse();
}

export function calculateOptimalQty(demandQty, safetyRate = 0.2) {
  if (!Number.isFinite(safetyRate) || safetyRate < 0) {
    throw new RangeError("안전 재고 비율은 0 이상이어야 합니다.");
  }
  const demand = quantity(demandQty);
  return demand + Math.ceil(demand * safetyRate);
}

export function calculateOrderQty(currentQty, optimalQty) {
  return Math.max(0, quantity(optimalQty) - quantity(currentQty));
}

export function getInventoryRecommendations(
  products,
  demands,
  safetyRate = 0.2,
) {
  const byProduct = new Map(demands.map((demand) => [
    String(demand.productId ?? demand.product.id), demand,
  ]));

  const recommendations = [];
  for (const product of products) {
    const demand = byProduct.get(String(product.id));
    if (!demand) continue;
    const demandQty = quantity(demand.demandQty);
    const remainingDemandQty = Math.max(0, demandQty - quantity(demand.receivedOrderQty));
    const currentQty = quantity(product.qty);
    const optimalQty = calculateOptimalQty(remainingDemandQty, safetyRate);
    recommendations.push({
      product,
      currentQty,
      demandQty,
      remainingDemandQty,
      optimalQty,
      recommendedOrderQty: calculateOrderQty(currentQty, optimalQty),
    });
  }
  return recommendations;
}
