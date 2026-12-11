export default function PredictionChart({ items, inventory = false, weekLabel, emptyMessage }) {
  const series = inventory
    ? [
        { key: "currentQty", label: "현재 재고", color: "gray" },
        { key: "optimalQty", label: "적정 재고", color: "green" },
      ]
    : [{ key: "demandQty", label: "예측 수요", color: "green" }];
  const max = items.reduce(
    (highest, item) => Math.max(highest, ...series.map(({ key }) => item[key])),
    1,
  );
  const step = Math.ceil(max / 4);
  return (
    <div className="dashboard-predict-card">
      <h3>{inventory ? "적정 재고 예측 · 추천 발주량" : "이번 주 수요 예측"}</h3>
      <p>
        {inventory
          ? "이번 주 남은 예상 수요에 안전 재고 20% 적용"
          : weekLabel}
      </p>
      {inventory && (
        <div className="chart-legend">
          {series.map((field) => (
            <span key={field.key}>
              <i className={field.color} />
              {field.label}
            </span>
          ))}
        </div>
      )}
      {items.length === 0 ? (
        <p className="chart-empty">{emptyMessage}</p>
      ) : (
        <div className="predict-chart">
          <div className="chart-axis" aria-hidden="true">
            {[4, 3, 2, 1, 0].map((n) => (
              <span key={n}>{(step * n).toLocaleString()}</span>
            ))}
          </div>
          <div className="chart-scroll">
            <div
              className="chart-plot"
              style={{ minWidth: items.length * (inventory ? 106 : 80) }}
            >
              {items.map((item) => (
                <div className="chart-group" key={item.product.id}>
                  {series.map((field) => (
                    <div
                      key={field.key}
                      className={`bar ${field.color}`}
                      style={{
                        height: (item[field.key] / (4 * step)) * 100 + "%",
                      }}
                      title={item.product.name + " · " + field.label}
                    >
                      <span>{item[field.key].toLocaleString()}</span>
                    </div>
                  ))}
                  <div
                    className="chart-label"
                    title={inventory
                      ? item.product.name + " · 남은 예상 수요 " + item.remainingDemandQty.toLocaleString() + "개"
                      : item.product.name}
                  >
                    <span>{item.product.name}</span>
                    {inventory && (
                      <span>
                        발주 {item.recommendedOrderQty.toLocaleString()}개
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
