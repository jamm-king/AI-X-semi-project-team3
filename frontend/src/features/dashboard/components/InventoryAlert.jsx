export default function InventoryAlert({ items, shortage, emptyMessage }) {
  const rows = items.filter((item) =>
    shortage
      ? item.currentQty < item.optimalQty
      : item.currentQty > item.optimalQty,
  );
  return (
    <div className={`inventory-alert ${shortage ? "shortage" : "excess"}`}>
      <h3>
        {shortage ? "부족 알림" : "과잉 알림"}
        <small>현재 재고 / 적정 재고</small>
      </h3>
      {rows.map(({ product, currentQty, optimalQty }) => (
        <div className="summary-total-row" key={product.id}>
          <span>{product.name}</span>
          <span>
            {currentQty.toLocaleString()} / {optimalQty.toLocaleString()}개 ·{" "}
            <strong>
              {Math.abs(currentQty - optimalQty).toLocaleString()}개{" "}
              {shortage ? "부족" : "초과"}
            </strong>
          </span>
        </div>
      ))}
      {!rows.length && (
        <p>
          {items.length ? "해당 상품이 없습니다." : emptyMessage}
        </p>
      )}
    </div>
  );
}
