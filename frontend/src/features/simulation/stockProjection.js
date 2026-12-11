export function addDays(day, offset) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function getForecastPeriod(today) {
  const weekday = new Date(today + "T00:00:00Z").getUTCDay();
  return {
    start: weekday === 0 ? addDays(today, 1) : today,
    end: addDays(today, weekday === 0 ? 7 : 7 - weekday),
  };
}

export function projectStock(snapshot, expectedInbound) {
  if (snapshot.newDemandQty === null) return [];

  const dates = [];
  for (let day = snapshot.forecastStartDate; day <= snapshot.forecastEndDate; day = addDays(day, 1)) {
    dates.push(day);
  }
  const totalOutbound = snapshot.newDemandQty + snapshot.pendingQty;
  const arrival = dates.findIndex((date) => date === expectedInbound?.date);
  const beforeArrival = arrival < 0 ? 0 : Math.round(totalOutbound * arrival / dates.length);
  const incoming = arrival < 0 ? 0 : expectedInbound.qty;

  return dates.map((date, index) => {
    const afterArrival = arrival >= 0 && index >= arrival;
    const start = afterArrival ? arrival : 0;
    const end = !afterArrival && arrival >= 0 ? arrival : dates.length;
    const t = (index + 1 - start) / (end - start);
    const fraction = t * t * (3 - 2 * t);
    const initialStock = snapshot.currentQty + (afterArrival ? incoming - beforeArrival : 0);
    const segmentDemand = afterArrival ? totalOutbound - beforeArrival
      : arrival >= 0 ? beforeArrival : totalOutbound;

    return {
      date,
      stock: initialStock - Math.round(segmentDemand * fraction),
      inbound: index === arrival ? incoming : 0,
      beforeInbound: snapshot.currentQty - beforeArrival,
    };
  });
}
