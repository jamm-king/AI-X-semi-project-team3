import { useEffect, useRef, useState } from "react";
import { api } from "../api/axios";
import { dayKey } from "../features/dashboard/utils/inventory";
import StockChart from "../features/simulation/StockChart";
import {
  addDays, getForecastPeriod, projectStock,
} from "../features/simulation/stockProjection";
import "./QtySimulation.css";

async function fetchProducts(signal) {
  const products = [];
  for (let page = 1; ; page += 1) {
    const { data } = await api.get("/product", { params: { page, size: 100 }, signal });
    const { items, total } = data.data;
    products.push(...items);
    if (items.length === 0 || products.length >= total) return products;
  }
}

const QtySimulation = () => {
  const today = dayKey(new Date());
  const forecastPeriod = getForecastPeriod(today);
  const [productId, setProductId] = useState("");
  const [startDate, setStartDate] = useState(() => addDays(today, -14));
  const [inboundDate, setInboundDate] = useState(today);
  const [inboundQty, setInboundQty] = useState("0");
  const [products, setProducts] = useState([]);
  const [productStatus, setProductStatus] = useState("loading");
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchProducts(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setProducts(items);
        setProductStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setProductStatus("error");
      });
    return () => {
      controller.abort();
      request.current?.abort();
    };
  }, []);

  const handleSimulate = async (e) => {
    e.preventDefault();
    if (request.current) return;
    setErrorMsg("");
    setResult(null);

    const qty = Number(inboundQty);
    if (!Number.isSafeInteger(qty) || qty < 0) {
      setErrorMsg("예상 입고량은 0 이상의 정수로 입력해 주세요.");
      return;
    }
    if (qty > 0 && !inboundDate) {
      setErrorMsg("예상 입고일을 선택해 주세요.");
      return;
    }
    if (inboundDate && inboundQty === "") {
      setErrorMsg("예상 입고량을 입력해 주세요.");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const { data } = await api.get("/simulation", {
        params: { productId, startDate },
        signal: controller.signal,
      });
      const snapshot = data.data;
      if (
        qty > 0 &&
        (inboundDate < snapshot.forecastStartDate || inboundDate > snapshot.forecastEndDate)
      ) {
        setErrorMsg("예상 입고일은 예측 기간 안에서 선택해 주세요.");
        return;
      }
      setResult({
        snapshot,
        projection: projectStock(snapshot, qty > 0 ? { date: inboundDate, qty } : null),
        product: products.find((item) => String(item.id) === productId)?.name,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const detail = error.response?.data?.detail;
      setErrorMsg(typeof detail === "string" ? detail : "재고 시뮬레이션 데이터를 불러오지 못했습니다.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return (
    <section className="simulation-page">
      <div className="simulation-header">
        <h2 className="simulation-title">재고 시뮬레이션</h2>
        <p className="simulation-desc">과거 재고를 확인하고 예정 입고가 남은 기간의 재고에 미치는 영향을 살펴보세요.</p>
      </div>

      {productStatus === "error" && <p className="simulation-alert" role="alert">상품 목록을 불러오지 못했습니다.</p>}
      {errorMsg && <p className="simulation-alert" role="alert">{errorMsg}</p>}

      <form className="simulation-form-card" onSubmit={handleSimulate}>
        <div className="simulation-form-grid">
          <div className="simulation-field simulation-field--wide">
            <label className="simulation-label" htmlFor="sim-product">상품</label>
            <select
              id="sim-product" className="simulation-select" value={productId}
              onChange={(e) => setProductId(e.target.value)} required
            >
              <option value="">{productStatus === "loading" ? "불러오는 중…" : "상품 선택"}</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>{product.code} {product.name}</option>
              ))}
            </select>
          </div>

          <div className="simulation-field">
            <label className="simulation-label" htmlFor="sim-start-date">조회 시작일</label>
            <input
              id="sim-start-date" type="date" className="simulation-input"
              value={startDate} max={today} onChange={(e) => setStartDate(e.target.value)} required
            />
          </div>

          <div className="simulation-field">
            <span className="simulation-label" id="sim-end-label">예측 종료일</span>
            <output className="simulation-input simulation-output" aria-labelledby="sim-end-label">
              {forecastPeriod.end}
            </output>
          </div>

          <div className="simulation-field">
            <label className="simulation-label" htmlFor="sim-inbound-date">예상 입고일</label>
            <input
              id="sim-inbound-date" type="date" className="simulation-input" value={inboundDate}
              min={forecastPeriod.start} max={forecastPeriod.end}
              disabled={inboundQty !== "" && Number(inboundQty) === 0}
              onChange={(e) => setInboundDate(e.target.value)}
            />
          </div>

          <div className="simulation-field simulation-field--narrow">
            <label className="simulation-label" htmlFor="sim-inbound-qty">예상 입고량 (개)</label>
            <input
              id="sim-inbound-qty" type="number" min="0" step="1" className="simulation-input"
              value={inboundQty} onChange={(e) => setInboundQty(e.target.value)}
            />
          </div>

          <div className="simulation-actions">
            <button type="submit" className="simulation-submit-btn" disabled={loading || !products.length}>
              {loading ? "조회 중…" : "그래프 그리기"}
            </button>
          </div>
        </div>
      </form>

      <section className="simulation-chart-card" aria-labelledby="sim-chart-title">
        <div className="simulation-chart-header">
          <h3 className="simulation-chart-title" id="sim-chart-title">재고 추이{result?.product && ` · ${result.product}`}</h3>
          {result && <span className="simulation-chart-subtitle">
            예측 구간 {result.snapshot.forecastStartDate} ~ {result.snapshot.forecastEndDate}
          </span>}
        </div>
        <div className="simulation-chart-body" aria-busy={loading}>
          {result ? (
            <>
              {result.snapshot.forecastUnavailable && (
                <p className="simulation-chart-note">예측을 표시할 수 없습니다. {result.snapshot.forecastUnavailable}</p>
              )}
              <StockChart {...result} />
            </>
          ) : (
            <p className="simulation-empty">{loading ? "재고 이력과 수요 예측을 불러오는 중입니다." : "상품을 선택하고 그래프를 그려 주세요."}</p>
          )}
        </div>
      </section>
    </section>
  );
};

export default QtySimulation;
