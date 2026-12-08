import DashboardFilter from "./components/DashboardFilter";
import SummaryCard from "./components/SummaryCard";
import PredictionChart from "./components/PredictionChart";
import InventoryAlert from "./components/InventoryAlert";
import useDashboard from "./hooks/useDashboard";
import "./Dashboard.css";

const Dashboard = () => {
  const {
    filters,
    setFilters,
    changeStartDate,
    resetFilters,
    products,
    sellers,
    buyers,
    summary,
    loading,
    errorMsg,
    retry,
    today,
  } = useDashboard();

  return (
    <section className="dashboard-page">
      <div className="dashboard-header">
        <h2 className="dashboard-title">대시보드</h2>
        <p className="dashboard-desc">
          상품, 고객사, 기간을 고르면 재고 현황과 예측을 함께 보여준다
        </p>
      </div>
      <DashboardFilter
        filters={filters}
        setFilters={setFilters}
        changeStartDate={changeStartDate}
        resetFilters={resetFilters}
        products={products}
        sellers={sellers}
        buyers={buyers}
        today={today}
      />
      {errorMsg && (
        <div className="dashboard-alert" role="alert">
          {errorMsg}
          <button type="button" onClick={retry}>
            다시 조회
          </button>
        </div>
      )}
      {loading && <p role="status">현황을 불러오는 중입니다.</p>}
      {summary && (
        <>
          <div className="dashboard-summary-grid">
            <div className="dashboard-summary-card">
              <h3>전체 현황</h3>
              <div className="summary-total">
                <div className="summary-total-row">
                  <span>입고량</span>
                  <strong>{summary.inbound.toLocaleString()}개</strong>
                </div>
                <div className="summary-total-row">
                  <span>출고량</span>
                  <strong>{summary.outbound.toLocaleString()}개</strong>
                </div>
                <div className="summary-total-row">
                  <span>{filters.buyerId || filters.sellerId ? "관련 상품 재고" : "재고량"}</span>
                  <strong>{summary.stock.toLocaleString()}개</strong>
                </div>
              </div>
            </div>
            <SummaryCard
              title="입고량"
              summary={summary}
              color="green"
              field="inbound"
            />
            <SummaryCard
              title="출고량"
              summary={summary}
              color="brown"
              field="outbound"
            >
              <p>
                판매 {summary.sales.toLocaleString()} · 판매 외{" "}
                {summary.other.toLocaleString()}
              </p>
            </SummaryCard>
            <SummaryCard
              title={filters.buyerId || filters.sellerId ? "관련 상품 재고" : "재고량"}
              summary={summary}
              color="gray"
              field="stock"
            >
              <p>{summary.stockDate} 기준</p>
            </SummaryCard>
          </div>
          <h3>수요 · 재고 예측</h3>
          <div className="dashboard-predict-grid">
            <PredictionChart
              items={summary.recommendations}
              weekLabel={summary.forecastWeekStart + " ~ " + summary.forecastWeekEnd}
              emptyMessage={summary.forecastEmptyMessage}
            />
            <PredictionChart
              items={summary.recommendations}
              emptyMessage={summary.forecastEmptyMessage}
              inventory
            />
            <InventoryAlert
              items={summary.recommendations}
              emptyMessage={summary.forecastEmptyMessage}
              shortage
            />
            <InventoryAlert
              items={summary.recommendations}
              emptyMessage={summary.forecastEmptyMessage}
            />
          </div>
        </>
      )}
    </section>
  );
};

export default Dashboard;
