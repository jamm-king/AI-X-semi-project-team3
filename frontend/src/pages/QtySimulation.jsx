import React, { useState } from "react";
import { api } from "../api/axios";
import "./QtySimulation.css";

const QtySimulation = () => {
  // 선택된 상품 ID 상태
  const [selectedProductId, setSelectedProductId] = useState("");
  // 예측 기간 시작일 및 종료일 상태
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // 발주 입고 날짜(기간) 시작일 및 종료일 상태
  const [inboundStartDate, setInboundStartDate] = useState("");
  const [inboundEndDate, setInboundEndDate] = useState("");
  // 발주량 상태
  const [orderQty, setOrderQty] = useState("");
  // 상품 목록 상태
  const [products, setProducts] = useState([]);
  // 예측 수요 데이터 목록 상태
  const [demands, setDemands] = useState([]);
  // 오류 메시지 상태
  const [errorMsg, setErrorMsg] = useState("");
  // 조회 로딩 상태
  const [loading, setLoading] = useState(false);

  // 입력값 기준으로 수요 데이터를 조회하고 시뮬레이션 그래프 데이터를 갱신
  const handleSimulate = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const { data } = await api.get("/demand", {
        params: {
          productId: Number(selectedProductId),
          date: startDate,
        },
      });
      const payload = data?.data ?? data;
      setDemands(Array.isArray(payload) ? payload : payload ? [payload] : []);
    } catch {
      setErrorMsg("재고 시뮬레이션 데이터를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="simulation-page">
      <div className="simulation-header">
        <h2 className="simulation-title">재고 시뮬레이션</h2>
        <p className="simulation-desc">
          예측 기간, 발주 날짜, 발주량을 넣으면 앞으로의 재고량을 예측해 그래프로 그린다
        </p>
      </div>

      {errorMsg && (
        <div className="simulation-alert" role="alert">
          {errorMsg}
        </div>
      )}

      <form className="simulation-form-card" onSubmit={handleSimulate}>
        <div className="simulation-form-grid">
          <div className="simulation-field simulation-field--wide">
            <label className="simulation-label" htmlFor="sim-product">
              상품
            </label>
            <select
              id="sim-product"
              className="simulation-select"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              <option value="">상품 선택</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.code} {product.name}
                </option>
              ))}
            </select>
          </div>

          <div className="simulation-field">
            <label className="simulation-label" htmlFor="sim-start-date">
              기간
            </label>
            <div className="simulation-date-range">
              <input
                id="sim-start-date"
                type="date"
                className="simulation-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <span className="simulation-range-sep">~</span>
              <input
                id="sim-end-date"
                type="date"
                aria-label="예측 종료일"
                className="simulation-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="simulation-field">
            <label className="simulation-label" htmlFor="sim-inbound-start">
              날짜 (기간)
            </label>
            <div className="simulation-date-range">
              <input
                id="sim-inbound-start"
                type="date"
                className="simulation-input"
                value={inboundStartDate}
                onChange={(e) => setInboundStartDate(e.target.value)}
              />
              <span className="simulation-range-sep">~</span>
              <input
                id="sim-inbound-end"
                type="date"
                aria-label="발주 입고 종료일"
                className="simulation-input"
                value={inboundEndDate}
                onChange={(e) => setInboundEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="simulation-field simulation-field--narrow">
            <label className="simulation-label" htmlFor="sim-order-qty">
              수량 (개)
            </label>
            <input
              id="sim-order-qty"
              type="number"
              className="simulation-input"
              value={orderQty}
              onChange={(e) => setOrderQty(e.target.value)}
            />
          </div>

          <div className="simulation-actions">
            <button
              type="submit"
              className="simulation-submit-btn"
              disabled={loading}
            >
              그래프 그리기
            </button>
          </div>
        </div>
      </form>

      <div className="simulation-chart-card">
        <div className="simulation-chart-header">
          <h3 className="simulation-chart-title">예측 재고량</h3>
          <span className="simulation-chart-subtitle">
            주마다 예상 재고 · 발주 기간 내 입고 반영
          </span>
        </div>

        <div className="simulation-chart-body">
          {/* 예측 재고량 그래프 렌더링 영역 (데이터 건수: {demands.length}) */}
        </div>
      </div>
    </section>
  );
};

export default QtySimulation;