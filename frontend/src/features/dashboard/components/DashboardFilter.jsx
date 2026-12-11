import { useRef } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

function PeriodInput(props) {
  return <input {...props} readOnly />;
}

export default function DashboardFilter({
  filters,
  setFilters,
  changeStartDate,
  resetFilters,
  products,
  sellers,
  buyers,
  today,
}) {
  const { productId, sellerId, buyerId, startDate } = filters;
  const picker = useRef(null);
  const endDate = new Date(today + "T00:00:00");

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
            ref={picker}
            selectsRange
            startDate={startDate}
            endDate={endDate}
            maxDate={endDate}
            onChange={([date]) => changeStartDate(date)}
            onSelect={() => picker.current?.setOpen(false)}
            customInput={<PeriodInput />}
            dateFormat="yyyy-MM-dd"
            rangeSeparator=" ~ "
            ariaLabelledBy="dashboard-period"
            isClearable
            className="filter"
          />
        </div>
      </div>
    </>
  );
}
