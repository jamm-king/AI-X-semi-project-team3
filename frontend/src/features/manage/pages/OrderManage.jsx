import { useRef, useState } from "react";
import { api } from "../../../api/axios";
import "../Manage.css";
import "./Order.css";
import ManageLayout from "../components/ManageLayout";
import ManageForm from "../components/ManageForm";
import FormField from "../components/FormField";
import ManageTable from "../components/ManageTable";
import RowActions from "../components/RowActions";
import useManage from "../hooks/useManage";
import useRowEdit from "../hooks/useRowEdit";
import { fetchManageList } from "../api/fetchManageList";

const EMPTY_DATA = { orders: [], products: [], buyers: [] };
const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort(
    (a, b) =>
      String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0),
  );
const isValidInput = (date, buyerId, details) =>
  Boolean(date && buyerId && details.length) &&
  details.every(
    (detail) =>
      detail.productId &&
      Number.isInteger(Number(detail.qty)) &&
      Number(detail.qty) > 0,
  );

const COLUMNS = [
  { key: "주문일", label: "주문일" },
  { key: "판매처", label: "판매처" },
  { key: "상품", label: "상품" },
  { key: "수량", label: "수량", className: "text-right" },
  { key: "상태", label: "출고 상태", className: "text-center" },
  { key: "관리", label: "관리", className: "text-center" },
];

async function fetchData(page, pageSize) {
  const [orders, products, buyers] = await Promise.all([
    fetchManageList("/order", page + 1, pageSize),
    fetchManageList("/product", 1, 100),
    fetchManageList("/buyer", 1, 100),
  ]);
  const normalizedOrders = orders.map((order) => {
    const details = order.orderDetails ?? order.items ?? [order];
    return {
      id: order.id,
      date: order.date ?? order.order_date,
      buyerId: order.buyerId ?? order.buyer_id ?? order.buyer?.id,
      buyer: order.buyer,
      orderDetails: details.map((detail) => ({
        id: detail === order ? undefined : detail.id,
        productId: detail.productId ?? detail.product_id ?? detail.product?.id,
        product: detail.product,
        state: detail.state,
        qty: detail.qty ?? detail.order_qty ?? detail.orderQty,
      })),
    };
  });
  return { orders: sortDesc(normalizedOrders), products, buyers };
}

const OrderManage = () => {
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest } =
    useManage({ fetchData, emptyData: EMPTY_DATA, pageSize: 5 });
  const { orders, products, buyers } = items;
  const { draft, startEdit, updateDraft, resetEdit, isEditing } = useRowEdit();
  const [date, setDate] = useState(today());
  const [selectedBuyer, setBuyerId] = useState(null);
  const buyerId = selectedBuyer ?? buyers[0]?.id ?? "";
  const nextDetailKey = useRef(1);
  const [orderDetails, setOrderDetails] = useState([
    { key: 0, productId: "", qty: "" },
  ]);

  function addOrderDetail() {
    const detail = { key: nextDetailKey.current++, productId: "", qty: "" };
    setOrderDetails((prev) => [...prev, detail]);
  }

  function updateOrderDetail(key, field, value) {
    setOrderDetails((prev) =>
      prev.map((detail) =>
        detail.key === key ? { ...detail, [field]: value } : detail,
      ),
    );
  }

  function removeOrderDetail(key) {
    setOrderDetails((prev) => prev.filter((detail) => detail.key !== key));
  }

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id));
  const findBuyer = (id) => buyers.find((b) => Number(b.id) === Number(id));
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isValidInput(date, buyerId, orderDetails)) {
      return setErrorMsg("주문일, 판매처, 상품, 수량을 올바르게 입력하세요.");
    }
    const payload = {
      date,
      buyerId: Number(buyerId),
      orderDetails: orderDetails.map((detail) => ({
        productId: Number(detail.productId),
        qty: Number(detail.qty),
      })),
    };

    await execRequest(async () => {
      await api.post("/order", payload);
      setOrderDetails([
        { key: nextDetailKey.current++, productId: "", qty: "" },
      ]);
    }, "등록에 실패했습니다.");
  };

  const handleEdit = (row) => {
    setErrorMsg("");
    startEdit(row.id, {
      date: toDateInput(row.date),
      buyerId: row.buyerId,
      orderDetails: row.orderDetails.map((detail) => ({ ...detail })),
    });
  };

  const saveEdit = async (row) => {
    if (!draft) return;
    if (!isValidInput(draft.date, draft.buyerId, draft.orderDetails)) {
      return setErrorMsg("수정할 값을 확인하세요.");
    }
    const payload = {
      id: row.id,
      date: `${draft.date}T00:00:00`,
      buyerId: Number(draft.buyerId),
      orderDetails: draft.orderDetails.map((detail) => ({
        id: detail.id,
        productId: Number(detail.productId),
        qty: Number(detail.qty),
      })),
    };

    await execRequest(async () => {
      await api.put("/order", payload);
      resetEdit();
    }, "수정에 실패했습니다.");
  };

  const handleDelete = async (id) => {
    await execRequest(async () => {
      await api.delete(`/order/${id}`);
      if (isEditing(id)) resetEdit();
    }, "삭제에 실패했습니다.");
  };

  const productOptions = products.map((p) => (
    <option key={p.id} value={p.id}>
      {p.code ? `${p.code} ${p.name}` : p.name}
    </option>
  ));
  const buyerOptions = buyers.map((b) => (
    <option key={b.id} value={b.id}>
      {b.name}
    </option>
  ));

  function updateDetailDraft(index, field, value) {
    updateDraft(
      "orderDetails",
      draft.orderDetails.map((detail, i) =>
        i === index ? { ...detail, [field]: value } : detail,
      ),
    );
  }

  return (
    <ManageLayout
      title="주문 관리"
      description="주문 내역을 등록·수정·삭제한다"
      errorMsg={errorMsg}
    >
      <ManageForm
        onSubmit={handleCreate}
        submitPlacement="footer"
        details={
          <div className="order-details">
            {orderDetails.map((orderDetail) => (
              <div className="order-detail" key={orderDetail.key}>
                <FormField
                  label="상품"
                  htmlFor={`order-product-${orderDetail.key}`}
                  className="manage-field--wide"
                >
                  <select
                    id={`order-product-${orderDetail.key}`}
                    className="manage-select"
                    value={orderDetail.productId}
                    onChange={(e) =>
                      updateOrderDetail(
                        orderDetail.key,
                        "productId",
                        e.target.value,
                      )
                    }
                    required
                  >
                    <option value="">상품 선택</option>
                    {productOptions}
                  </select>
                </FormField>
                <FormField
                  label="수량 (개)"
                  htmlFor={`order-qty-${orderDetail.key}`}
                  className="manage-field--narrow"
                >
                  <input
                    id={`order-qty-${orderDetail.key}`}
                    type="number"
                    min="1"
                    className="manage-input"
                    placeholder="200"
                    value={orderDetail.qty}
                    onChange={(e) =>
                      updateOrderDetail(orderDetail.key, "qty", e.target.value)
                    }
                    required
                  />
                </FormField>
                <button
                  type="button"
                  className="order-detail-delete-btn"
                  onClick={() => removeOrderDetail(orderDetail.key)}
                  disabled={orderDetails.length === 1}
                >
                  삭제
                </button>
              </div>
            ))}
            <button
              type="button"
              className="order-detail-add-btn"
              onClick={addOrderDetail}
            >
              + 상품 추가
            </button>
          </div>
        }
      >
        <FormField label="주문일" htmlFor="order-date">
          <input
            id="order-date"
            type="date"
            className="manage-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </FormField>
        <FormField label="판매처" htmlFor="order-buyer">
          <select
            id="order-buyer"
            className="manage-select"
            value={buyerId}
            onChange={(e) => setBuyerId(e.target.value)}
          >
            {buyerOptions}
          </select>
        </FormField>
      </ManageForm>
      <ManageTable
        title="주문 내역"
        columns={COLUMNS}
        count={orders.length}
        page={page}
        onPageChange={setPage}
        hasNext={orders.length === pageSize}
        emptyMessage="주문 내역이 없습니다."
      >
        {orders.map((order) => {
          const buyer = findBuyer(order.buyerId) ?? order.buyer;
          const editing = isEditing(order.id);
          const details = editing ? draft.orderDetails : order.orderDetails;

          return details.map((detail, index) => {
            const product = findProduct(detail.productId) ?? detail.product;
            const isFirst = index === 0;

            return (
              <tr key={`${order.id}-${detail.id ?? index}`}>
                {isFirst && (
                  <>
                    <td rowSpan={details.length}>
                      {editing ? (
                        <input
                          className="manage-cell-input"
                          type="date"
                          aria-label="주문일"
                          value={draft.date}
                          onChange={(e) => updateDraft("date", e.target.value)}
                        />
                      ) : (
                        toDateInput(order.date)
                      )}
                    </td>

                    <td rowSpan={details.length}>
                      {editing ? (
                        <select
                          className="manage-cell-select"
                          aria-label="판매처"
                          value={draft.buyerId}
                          onChange={(e) =>
                            updateDraft("buyerId", e.target.value)
                          }
                        >
                          {buyerOptions}
                        </select>
                      ) : (
                        (buyer?.name ?? "-")
                      )}
                    </td>
                  </>
                )}

                <td>
                  {editing ? (
                    <select
                      className="manage-cell-select"
                      aria-label="상품"
                      value={detail.productId}
                      onChange={(e) =>
                        updateDetailDraft(index, "productId", e.target.value)
                      }
                    >
                      {productOptions}
                    </select>
                  ) : (
                    (product?.name ?? "-")
                  )}
                </td>

                <td className="text-right manage-qty-cell">
                  {editing ? (
                    <input
                      className="manage-cell-input manage-cell-input--num"
                      type="number"
                      min="1"
                      aria-label="수량"
                      value={detail.qty}
                      onChange={(e) =>
                        updateDetailDraft(index, "qty", e.target.value)
                      }
                    />
                  ) : (
                    `${Number(detail.qty).toLocaleString()}개`
                  )}
                </td>

                <td className="text-center">
                  <span className="order-status" data-status={detail.state}>
                    {detail.state ?? "-"}
                  </span>
                </td>

                {isFirst && (
                  <td rowSpan={details.length} className="text-center">
                    <RowActions
                      isEditing={editing}
                      onEdit={() => handleEdit(order)}
                      onSave={() => saveEdit(order)}
                      onCancel={resetEdit}
                      onDelete={() => handleDelete(order.id)}
                    />
                  </td>
                )}
              </tr>
            );
          });
        })}
      </ManageTable>
    </ManageLayout>
  );
};

export default OrderManage;
