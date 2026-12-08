import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

export default function DashboardFilter({
  filters,
  setFilters,
  changeDateRange,
  resetFilters,
  products,
  sellers,
  buyers,
}) {
  const { productId, sellerId, buyerId, dateRange } = filters;
  const [startDate, endDate] = dateRange;

  return (
    <>
      <div className="dashboard-filter-grid">
        <h3>현재 현황</h3>
        <button
          onClick={resetFilters}
          className="filter"
          type="button"
          aria-pressed={!productId && !sellerId && !buyerId}
        >
          전체
        </button>
        <select
          id="filter-product"
          className="filter"
          aria-label="상품별"
          value={productId}
          onChange={(e) =>
            setFilters({ ...filters, productId: e.target.value })
          }
        >
          <option value="">상품별</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code ? p.code + " " + p.name : p.name}
            </option>
          ))}
        </select>
        <select
          id="filter-seller"
          className="filter"
          aria-label="매입처별 입고량"
          value={sellerId}
          onChange={(e) => setFilters({ ...filters, sellerId: e.target.value })}
        >
          <option value="">매입처별</option>
          {sellers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          id="filter-buyer"
          className="filter"
          aria-label="판매처별 출고량"
          value={buyerId}
          onChange={(e) => setFilters({ ...filters, buyerId: e.target.value })}
        >
          <option value="">판매처별</option>
          {buyers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <div className="dashboard-duration">
          <span id="dashboard-period">기간</span>
          <DatePicker
            selectsRange
            startDate={startDate}
            endDate={endDate}
            maxDate={new Date()}
            onChange={changeDateRange}
            dateFormat="yyyy-MM-dd"
            placeholderText="기간별"
            ariaLabelledBy="dashboard-period"
            isClearable
            className="filter"
          />
        </div>
      </div>
      {(sellerId || buyerId) && (
        <p>
          매입처는 입고량에, 판매처는 출고량에 적용됩니다. 재고와 예측은 상품
          기준입니다.
        </p>
      )}
    </>
  );
}
