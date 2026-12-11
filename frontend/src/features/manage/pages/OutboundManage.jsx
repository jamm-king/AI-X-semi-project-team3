import { useCallback, useState } from "react";
import { api } from "../../../api/axios";
import "../Manage.css";
import ManageLayout from "../components/ManageLayout";
import ManageForm from "../components/ManageForm";
import FormField from "../components/FormField";
import ManageTable from "../components/ManageTable";
import RowActions from "../components/RowActions";
import useManage from "../hooks/useManage";
import useRowEdit from "../hooks/useRowEdit";
import { fetchManageRows } from "../api/fetchManageList";

const SALE = "판매";
const OTHER = "판매 외 출고";

const EMPTY_DATA = { outbounds: [], products: [], orders: [] };
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const toDateInput = (date) => date.slice(0, 10);

const COLUMNS = [
  { key: "출고일", label: "출고일" },
  { key: "구분", label: "구분" },
  { key: "상품명", label: "상품명" },
  { key: "판매처", label: "판매처" },
  { key: "수량", label: "수량", className: "text-right" },
  { key: "관리", label: "관리", className: "text-center" },
];

async function fetchOptions(path, params = {}) {
  const options = [];
  for (let page = 1; ; page++) {
    const { data } = await api.get(path, { params: { ...params, page, size: 100 } });
    const { items, total } = data.data;
    options.push(...items);
    if (!items.length || options.length >= total) return options;
  }
}

async function fetchData(page, pageSize, selectedId) {
  const [outbounds, products, orders] = await Promise.all([
    fetchManageRows("/outbound", page + 1, pageSize, selectedId),
    fetchOptions("/product"),
    fetchOptions("/order", { readyToShip: true }),
  ]);
  outbounds.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return { outbounds, products, orders };
}

function productOptions(products) {
  return products.map((product) => (
    <option key={product.id} value={product.id}>
      {product.code} {product.name}
    </option>
  ));
}

function SaleItems({ rows, onChange }) {
  return (
    <div className="outbound-order-items">
      <div className="manage-table-wrap">
        <table className="manage-table" aria-label="상품별 판매 출고 수량">
          <thead>
            <tr>
              <th>상품명</th>
              <th className="text-right">주문 수량</th>
              <th className="text-right">현재고</th>
              <th>처리</th>
              <th className="text-right">출고 수량</th>
              <th className="text-right">부족 수량</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ product, orderQty, limit, value, valid, action }) => (
              <tr key={product.id}>
                <td>{product.name}</td>
                <td className="text-right">{orderQty.toLocaleString()}개</td>
                <td className="text-right">{product.qty.toLocaleString()}개</td>
                <td>
                  <select
                    className="manage-cell-select"
                    aria-label={`${product.name} 출고 처리`}
                    value={action}
                    onChange={(e) => {
                      const next = e.target.value;
                      onChange(product.id, next, next === "SHIP" ? String(limit) : "0");
                    }}
                  >
                    <option value="SHIP" disabled={limit === 0}>출고</option>
                    <option value="HOLD">보류</option>
                    <option value="FAIL">출고 실패</option>
                  </select>
                </td>
                <td className="text-right">
                  <input
                    className="manage-cell-input manage-cell-input--num"
                    aria-label={`${product.name} 출고 수량`}
                    type="number"
                    min="0"
                    max={limit}
                    disabled={action === "FAIL" || (limit === 0 && value === "0")}
                    required
                    value={value}
                    onChange={(e) => {
                      const qty = e.target.value;
                      onChange(product.id, qty !== "" && Number(qty) === 0 ? "HOLD" : "SHIP", qty);
                    }}
                  />
                </td>
                <td className="text-right">
                  {valid ? `${(orderQty - Number(value)).toLocaleString()}개` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const OutboundManage = ({ selectedId = null }) => {
  const fetchRows = useCallback(
    (page, pageSize) => fetchData(page, pageSize, selectedId),
    [selectedId],
  );
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest, loading } =
    useManage({ fetchData: fetchRows, emptyData: EMPTY_DATA });
  const { outbounds, products, orders } = items;
  const { draft, startEdit, updateDraft, resetEdit, isEditing } = useRowEdit();
  const [date, setDate] = useState(today);
  const [type, setType] = useState(SALE);
  const [orderId, setOrderId] = useState("");
  const [decisions, setDecisions] = useState({});
  const [selectedProduct, setProductId] = useState(null);
  const productId = selectedProduct ?? String(products[0]?.id ?? "");
  const [qty, setQty] = useState("");
  const order = orders.find((item) => String(item.id) === orderId);
  const rows = (order?.orderDetails ?? [])
    .filter((item) => item.state === "주문접수")
    .map(({ product, orderQty }) => {
      const limit = Math.min(orderQty, product.qty);
      const { action, value } = decisions[product.id] ?? {
        action: limit > 0 ? "SHIP" : "HOLD",
        value: String(limit),
      };
      const amount = Number(value);
      const valid = value !== "" && Number.isSafeInteger(amount) && amount >= 0 && amount <= limit;
      return { product, orderQty, limit, value, valid, action };
    });

  const selectOrder = (id) => {
    setOrderId(id);
    setDecisions({});
    setErrorMsg("");
  };

  const changeDecision = (id, action, value) => {
    setDecisions((prev) => ({ ...prev, [id]: { action, value } }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!date) return setErrorMsg("출고일을 입력하세요.");
    const shipments = rows.filter((row) => row.action === "SHIP");
    const failures = rows.filter((row) => row.action === "FAIL");
    if (type === SALE) {
      if (!order || !rows.length) return setErrorMsg("출고할 주문을 선택하세요.");
      if (rows.some((row) => !row.valid)) {
        return setErrorMsg("출고 수량은 주문 수량과 현재고를 넘지 않는 0 이상의 정수로 입력하세요.");
      }
      if (!shipments.length && !failures.length) {
        return setErrorMsg("출고하거나 실패 처리할 상품을 선택하세요.");
      }
      if (failures.length) {
        const names = failures.map((row) => row.product.name).join("\n");
        const question = shipments.length
          ? `다음 상품을 출고 실패로 처리하고 다른 ${shipments.length}개 품목을 출고하시겠습니까?`
          : "다음 상품을 출고 실패로 처리하시겠습니까?";
        if (!window.confirm(`${question}\n\n${names}`)) return;
      }
    } else if (!productId || !Number.isSafeInteger(Number(qty)) || Number(qty) < 1) {
      return setErrorMsg("상품을 선택하고 수량을 양의 정수로 입력하세요.");
    }

    const payload = type === SALE
      ? {
          date,
          type: "SALE",
          orderId: order.id,
          items: shipments.map(({ product, value }) => ({
            productId: product.id,
            qty: Number(value),
          })),
          failedProductIds: failures.map((row) => row.product.id),
        }
      : { date, type: "OTHER", productId: Number(productId), qty: Number(qty) };

    await execRequest(async () => {
      await api.post("/outbound", payload);
      selectOrder("");
      setQty("");
    }, "출고 등록에 실패했습니다.");
  };

  const handleEdit = (row) => {
    setErrorMsg("");
    startEdit(row.id, {
      date: toDateInput(row.date),
      productId: String(row.product.id),
      qty: String(row.qty),
    });
  };

  const saveEdit = async (row) => {
    if (!draft) return;
    const quantity = Number(draft.qty);
    if (!draft.date || !draft.productId || !Number.isSafeInteger(quantity) || quantity < 1) {
      return setErrorMsg("출고일, 상품, 수량을 확인하세요.");
    }

    await execRequest(async () => {
      await api.put("/outbound", {
        id: row.id,
        date: draft.date,
        type: row.type === SALE ? "SALE" : "OTHER",
        productId: Number(draft.productId),
        qty: quantity,
      });
      resetEdit();
    }, "출고 수정에 실패했습니다.");
  };

  const handleDelete = async (id) => {
    setErrorMsg("");

    await execRequest(async () => {
      await api.delete(`/outbound/${id}`);
      if (isEditing(id)) resetEdit();
    }, "출고 삭제에 실패했습니다.");
  };

  const renderTypeBadge = (rowType) =>
    rowType === OTHER ? (
      <span className="manage-badge manage-badge--warn">판매 외 출고</span>
    ) : (
      <span className="manage-badge manage-badge--ok">판매</span>
    );

  return (
    <ManageLayout
      title="출고 관리"
      description="판매와 판매 외 출고 내역을 등록·수정·삭제한다"
      errorMsg={errorMsg}
    >
      <ManageForm
        onSubmit={handleCreate}
        submitPlacement={type === SALE && order ? "footer" : "inline"}
        details={order && type === SALE && (
          <SaleItems rows={rows} onChange={changeDecision} />
        )}
      >
        <FormField label="출고일" htmlFor="outbound-date">
          <input
            id="outbound-date"
            type="date"
            className="manage-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </FormField>

        <FormField label="구분" htmlFor="outbound-type">
          <select
            id="outbound-type"
            className="manage-select"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value={SALE}>판매</option>
            <option value={OTHER}>판매 외 출고</option>
          </select>
        </FormField>

        {type === SALE ? (
          <FormField label="주문" htmlFor="outbound-order" className="manage-field--wide">
            <select
              id="outbound-order"
              className="manage-select"
              value={order ? orderId : ""}
              onChange={(e) => selectOrder(e.target.value)}
            >
              <option value="">{orders.length ? "주문 선택" : "접수된 주문이 없습니다"}</option>
              {orders.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} · {toDateInput(item.date)} · {item.buyer?.name ?? "판매처 없음"}
                </option>
              ))}
            </select>
          </FormField>
        ) : (
          <>
            <FormField label="상품" htmlFor="outbound-product" className="manage-field--wide">
              <select
                id="outbound-product"
                className="manage-select"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              >
                {productOptions(products)}
              </select>
            </FormField>
            <FormField label="수량 (개)" htmlFor="outbound-qty" className="manage-field--narrow">
              <input
                id="outbound-qty"
                type="number"
                min="1"
                className="manage-input"
                placeholder="120"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </FormField>
          </>
        )}
      </ManageForm>
      <ManageTable
        singleResult={selectedId !== null}
        loading={loading}
        title="출고 내역"
        columns={COLUMNS}
        count={outbounds.length}
        page={page}
        onPageChange={setPage}
        hasNext={outbounds.length === pageSize}
        emptyMessage="출고 내역이 없습니다."
      >
        {outbounds.map((row) => {
          const editing = isEditing(row.id);
          return (
            <tr key={row.id}>
              <td>
                {editing ? (
                  <input
                    type="date"
                    className="manage-cell-input"
                    value={draft.date}
                    onChange={(e) => updateDraft("date", e.target.value)}
                  />
                ) : (
                  toDateInput(row.date)
                )}
              </td>

              <td>{renderTypeBadge(row.type)}</td>
              <td>
                {editing && row.type === OTHER ? (
                  <select
                    className="manage-cell-select"
                    value={draft.productId}
                    onChange={(e) => updateDraft("productId", e.target.value)}
                  >
                    {productOptions(products)}
                  </select>
                ) : row.product.name}
              </td>
              <td>{row.buyer?.name ?? "—"}</td>
              <td className="text-right manage-qty-cell">
                {editing ? (
                  <input
                    type="number"
                    min="1"
                    className="manage-cell-input manage-cell-input--num"
                    value={draft.qty}
                    onChange={(e) => updateDraft("qty", e.target.value)}
                  />
                ) : (
                  `${row.qty.toLocaleString()}개`
                )}
              </td>

              <td className="text-center">
                <RowActions
                  isEditing={editing}
                  onEdit={() => handleEdit(row)}
                  onSave={() => saveEdit(row)}
                  onCancel={resetEdit}
                  onDelete={() => handleDelete(row.id)}
                />
              </td>
            </tr>
          );
        })}
      </ManageTable>
    </ManageLayout>
  );
};

export default OutboundManage;
