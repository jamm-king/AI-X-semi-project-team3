import {
  calculateStockHistory,
  dayKey,
  getInventoryRecommendations,
  sumQty,
} from "./inventory";

export function getPartners(rows, key) {
  const partners = new Map();
  rows.forEach((row) => {
    const partner = row[key];
    if (partner?.id != null) partners.set(partner.id, partner);
  });
  return [...partners.values()];
}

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

export function getSummary(data, filters, start, end, today) {
  const { productId, sellerId, buyerId } = filters;
  const products = data.products.filter(
    (p) => !productId || String(p.id) === productId,
  );
  const matchesProduct = (row) =>
    !productId || String(row.product?.id ?? row.productId) === productId;
  const inbounds = data.inbounds.filter(matchesProduct);
  const outbounds = data.outbounds.filter(matchesProduct);
  const history = calculateStockHistory({
    currentQty: sumQty(products),
    inbounds,
    outbounds,
    startDate: start,
    endDate: end,
    stockDate: today,
  });

  const daily = new Map(history.map((day) => [day.date, day]));
  const selectedInbounds = inbounds.filter(
    (row) =>
      daily.has(dayKey(row.date)) &&
      (!sellerId || String(row.seller?.id ?? row.sellerId) === sellerId),
  );
  const selectedOutbounds = outbounds.filter(
    (row) =>
      daily.has(dayKey(row.date)) &&
      (!buyerId || String(row.buyer?.id ?? row.buyerId) === buyerId),
  );
  if (sellerId) {
    for (const day of history) day.inbound = 0;
    for (const row of selectedInbounds)
      daily.get(dayKey(row.date)).inbound += Number(row.qty);
  }
  if (buyerId) {
    for (const day of history) day.outbound = 0;
    for (const row of selectedOutbounds)
      daily.get(dayKey(row.date)).outbound += Number(row.qty);
  }

  const lastForecastDay = new Date(today);
  lastForecastDay.setUTCDate(lastForecastDay.getUTCDate() + 28);
  const forecastEnd = dayKey(lastForecastDay);
  const demands = data.demands.filter((row) => {
    const date = dayKey(row.date);
    return date > today && date <= forecastEnd;
  });
  return {
    inbound: sumQty(selectedInbounds),
    outbound: sumQty(selectedOutbounds),
    sales: sumQty(
      selectedOutbounds.filter((row) => ["SALE", "판매"].includes(row.type)),
    ),
    other: sumQty(
      selectedOutbounds.filter((row) =>
        ["OTHER", "판매 외 출고"].includes(row.type),
      ),
    ),
    stock: history.at(-1).stock,
    bars: groupHistory(history),
    recommendations: getInventoryRecommendations(products, demands),
  };
}
