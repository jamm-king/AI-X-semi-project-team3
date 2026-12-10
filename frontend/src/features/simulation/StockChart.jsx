import { calculateOptimalQty } from "../dashboard/utils/inventory";

const DAY_MS = 86_400_000;
const WIDTH = 940;
const HEIGHT = 350;
const LEFT = 76;
const RIGHT = 914;
const TOP = 25;
const BOTTOM = 303;

const formatQty = (qty) => qty.toLocaleString("ko-KR");
const dayNumber = (day) => Date.parse(day + "T00:00:00Z") / DAY_MS;

function curvePath(points) {
  return points.map((point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x} ${point.y}`;
    if (previous.x === point.x && previous.y === point.y) return "";
    const third = (point.x - previous.x) / 3;
    return `C ${previous.x + third} ${previous.y}, ${point.x - third} ${point.y}, ${point.x} ${point.y}`;
  }).join(" ");
}

export default function StockChart({ snapshot, projection }) {
  const currentTime = dayNumber(snapshot.today);
  const actual = [
    ...snapshot.history.map((row) => ({ ...row, time: dayNumber(row.date) })),
    { date: snapshot.today, time: currentTime, stock: snapshot.currentQty },
  ];
  const arrival = projection.find((row) => row.inbound > 0);
  const ending = projection.at(-1);
  const optimalQty = snapshot.newDemandQty == null ? null : calculateOptimalQty(snapshot.newDemandQty);
  const future = [];
  if (arrival) {
    const time = dayNumber(arrival.date);
    future.push({ time, stock: arrival.beforeInbound },
      { time: time + 0.5, stock: arrival.beforeInbound + arrival.inbound });
  }
  if (ending) future.push({ time: dayNumber(ending.date) + 1, stock: ending.stock });

  const first = actual[0].time;
  const last = dayNumber(snapshot.forecastEndDate) + 1;
  let min = 0;
  let max = Math.max(4, optimalQty ?? 0);
  for (const { stock } of [...actual, ...future]) {
    min = Math.min(min, stock);
    max = Math.max(max, stock);
  }
  const step = Math.ceil((max - min) / 4);
  const values = Array.from({ length: 5 }, (_, i) => min + i * step);
  const x = (time) => LEFT + ((time - first) / (last - first)) * (RIGHT - LEFT);
  const y = (stock) => BOTTOM - ((stock - values[0]) / (values[4] - values[0])) * (BOTTOM - TOP);
  const toPlot = (point) => ({ ...point, x: x(point.time), y: y(point.stock) });
  const actualPlot = actual.map(toPlot);
  const current = actualPlot.at(-1);
  const futurePlot = future.map(toPlot);
  const forecastX = snapshot.forecastStartDate === snapshot.today
    ? current.x
    : x(dayNumber(snapshot.forecastStartDate));
  const forecastAnchor = { x: forecastX, y: current.y };
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round(first + (last - 1 - first) * i / 4));
  const labels = [...new Set(ticks)];

  return (
    <>
      <div className="simulation-metrics">
        <div><span>현재고 · {snapshot.today.slice(5)}</span><strong>{formatQty(current.stock)}개</strong></div>
        {arrival && <div><span>예상 입고 · {arrival.date.slice(5)}</span><strong>+{formatQty(arrival.inbound)}개</strong></div>}
        {ending && <div><span>일요일 예상 재고 · {ending.date.slice(5)}</span><strong>{formatQty(ending.stock)}개</strong></div>}
      </div>
      <div className="simulation-legend">
        <span><i className="simulation-actual-key" />실제 기말재고</span>
        {projection.length > 0 && <span><i className="simulation-forecast-key" />예상 재고</span>}
      </div>
      <div className="simulation-chart-scroll">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="날짜별 실제 재고와 예상 재고">
          {projection.length > 0 && (
            <rect x={forecastX} y={TOP} width={RIGHT - forecastX} height={BOTTOM - TOP} fill="#edf8f5" />
          )}
          {ending && Math.min(ending.stock, arrival?.beforeInbound ?? current.stock) < 0 && (
            <rect x={forecastX} y={y(0)} width={RIGHT - forecastX} height={BOTTOM - y(0)} fill="#fff0ed" />
          )}
          {values.map((value) => (
            <g key={value}>
              <line x1={LEFT} x2={RIGHT} y1={y(value)} y2={y(value)} stroke="#e2e8f0" />
              <text x={LEFT - 10} y={y(value)} textAnchor="end" dominantBaseline="middle">{formatQty(value)}</text>
            </g>
          ))}
          {values[0] < 0 && optimalQty !== 0 && (
            <line x1={LEFT} x2={RIGHT} y1={y(0)} y2={y(0)} stroke="#b91c1c" strokeDasharray="4 4" />
          )}
          {labels.map((day) => (
            <text key={day} x={x(day)} y={BOTTOM + 24} textAnchor="middle">
              {new Date(day * DAY_MS).toISOString().slice(5, 10)}
            </text>
          ))}
          <line x1={current.x} x2={current.x} y1={TOP} y2={BOTTOM} stroke="#718396" strokeDasharray="3 5" />
          <path d={curvePath(actualPlot)} fill="none" stroke="#788797" strokeWidth="1.8" />
          {futurePlot.length > 0 && (
            <path d={curvePath([current, forecastAnchor, ...futurePlot])} fill="none" stroke="#0f766e" strokeWidth="2.5" strokeDasharray="6 4" />
          )}
          {optimalQty !== null && (
            <g>
              <line x1={LEFT} x2={RIGHT} y1={y(optimalQty)} y2={y(optimalQty)}
                stroke="#c24136" strokeDasharray="5 4" />
              <text className="simulation-target-label" x={RIGHT} y={y(optimalQty) < TOP + 18 ? y(optimalQty) + 16 : y(optimalQty) - 6} textAnchor="end">
                적정 재고 {formatQty(optimalQty)}개
              </text>
            </g>
          )}
          {actualPlot.slice(0, -1).map((point) => (
            <circle key={point.date} cx={point.x} cy={point.y} r="4" fill="transparent">
              <title>{`${point.date} 실제 기말재고 ${formatQty(point.stock)}개`}</title>
            </circle>
          ))}
          <text className="simulation-point-label" x={current.x} y={TOP - 9} textAnchor={current.x > RIGHT - 130 ? "end" : "start"}>현재 {formatQty(current.stock)}개</text>
        </svg>
      </div>
    </>
  );
}
