import React, { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/axios";
import "./Manage.css";
import "./Order.css";

const PAGE_SIZE = 20;

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort(
    (a, b) =>
      String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0),
  );
const isValidInput = (d, bId, ods) => {
  if (!(d && bId)) return false;
  ods.forEach((od) => {
    const pId = od.productId;
    const q = od.qty;
    if (!(pId && Number.isFinite(q) && q > 0)) return false;
  });
  return true;
};

const OrderManage = () => {
  const [orders, setOrders] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  const [date, setDate] = useState(today());
  const [buyerId, setBuyerId] = useState(null);
  const [orderDetails, setOrderDetails] = useState([]);
  const [productId, setProductId] = useState(null);
  const [qty, setQty] = useState(0);
  const [orderDetailId, setOrderDetailId] = useState(0);

  const addOrderDetail = () => {
    setOrderDetailId((prev) => prev + 1);
    setOrderDetails((prev) => [
      ...prev,
      { id: orderDetailId, productId: "", qty: "" },
    ]);
  };
  const updateOrderDetail = (id, field, value) => {
    setOrderDetails((prev) => {
      prev.map((orderDetail) => {
        orderDetail.id === id
          ? { ...orderDetail, [field]: value }
          : orderDetail;
      });
    });
  };
  const removeOrderDetail = (id) => {
    setOrderDetails((prev) => {
      prev.filter((orderDetail) => orderDetail.id !== id);
    });
  };

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id));
  const findBuyer = (id) => buyers.find((b) => Number(b.id) === Number(id));
  const resetEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  const execRequest = async (apiFn, failText) => {
    setErrorMsg("");
    try {
      await apiFn();
      await loadData();
    } catch {
      setErrorMsg(failText);
    }
  };

  const loadData = useCallback(async () => {
    setErrorMsg("");
    try {
      const [orderRes, productRes, buyerRes] = await Promise.all([
        api.get("/order", { params: { page, size: PAGE_SIZE } }),
        api.get("/product", { params: { page: 0, size: 100 } }),
        api.get("/buyer", { params: { page: 0, size: 100 } }),
      ]);
      const orderList = orderRes.data?.data ?? orderRes.data;
      const productList = productRes.data?.data ?? productRes.data;
      const buyerList = buyerRes.data?.data ?? buyerRes.data;
      if (
        !Array.isArray(orderList) ||
        !Array.isArray(productList) ||
        !Array.isArray(sellerList)
      ) {
        throw new Error("배열 형식 응답 아님");
      }
      setOrders(sortDesc(orderList));
      setProducts(productList);
      setBuyers(buyerList);
      if (prodList[0]) setProductId((prev) => prev || prodList[0].id);
      if (buyerList[0]) setBuyerId((prev) => prev || buyerList[0].id);
    } catch {
      setErrorMsg("데이터를 불러오지 못했습니다.");
    }
  }, [page]);

  useEffect(() => {
    loadData();
    addOrderDetail();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isValidInput(date, buyerId, orderDetails)) {
      return setErrorMsg("주문일, 판매처, 상품, 수량을 올바르게 입력하세요.");
    }
    const payload = {
      date,
      buyerId,
      orderDetails,
    };

    await execRequest(async () => {
      await api.post("/order", { data: payload });
      setQty("");
    }, "등록에 실패했습니다.");
  };

  const startEdit = (row) => {
    setErrorMsg("");
    setEditingId(row.id);
    setDraft({
      date: toDateInput(row.date),
      buyerId: row.buyerId,
      orderDetails: row.orderDetails,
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
      orderDetails: draft.orderDetails,
    };

    await execRequest(async () => {
      await api.put("/order", { data: payload });
      resetEdit();
    }, "수정에 실패했습니다.");
  };

  const handleDelete = async (id) => {
    await execRequest(async () => {
      await api.delete(`/outbound/${id}`);
      if (editingId === id) resetEdit();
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

  return (
    <section className="manage-page">
      <div className="manage-header">
        <h2 className="manage-title">주문 관리</h2>
        <p className="manage-desc">주문 내역을 등록·수정·삭제한다</p>
      </div>

      {errorMsg && <div className="manage-alert">{errorMsg}</div>}

      <form className="manage-form-card" onSubmit={handleCreate}>
        <div className="manage-form-grid">
          <div className="manage-field">
            <label className="manage-label">주문일</label>
            <input
              type="date"
              className="manage-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="manage-field">
            <label className="manage-label">판매처</label>
            <select
              className="manage-select"
              value={buyerId}
              onChange={(e) => setBuyerId(e.target.value)}
            >
              {buyerOptions}
            </select>
          </div>
        </div>
        <div className="order-details">
          {orderDetails.map((orderDetail) => (
            <div className="order-detail" key={orderDetail.id}>
              <div className="manage-field manage-field--wide">
                <label className="manage-label">상품</label>
                <select
                  className="manage-select"
                  value={orderDetail.productId}
                  onChange={(e) =>
                    updateOrderDetail(
                      orderDetail.id,
                      "productId",
                      e.target.value,
                    )
                  }
                  required
                >
                  <option value="">상품 선택</option>
                  {productOptions}
                </select>
              </div>
              <div className="manage-field manage-field--narrow">
                <label className="manage-label">수량 (개)</label>
                <input
                  type="number"
                  min="1"
                  className="manage-input"
                  placeholder="200"
                  value={orderDetail.qty}
                  onChange={(e) =>
                    updateOrderDetail(orderDetail.id, "qty", e.target.value)
                  }
                  required
                />
              </div>
              <button
                type="button"
                className="order-detail-delete-btn"
                onClick={() => removeOrderDetail(orderDetail.id)}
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
        <div className="manage-actions">
          <button type="submit" className="manage-submit-btn">
            등록
          </button>
        </div>
      </form>

      <div className="manage-list-card">
        <div className="manage-list-header">
          <div>
            <h3 className="manage-list-title">주문 내역</h3>
            <span className="manage-list-count">총 {orders.length}건</span>
          </div>
          <div className="manage-pagination">
            <button
              type="button"
              className="manage-page-btn"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              이전
            </button>
            <span className="manage-page-info">{page + 1} 페이지</span>
            <button
              type="button"
              className="manage-page-btn"
              disabled={orders.length < PAGE_SIZE}
              onClick={() => setPage((p) => p + 1)}
            >
              다음
            </button>
          </div>
        </div>

        <div className="manage-table-wrap">
          <table className="manage-table">
            <thead>
              <tr>
                <th>주문일</th>
                <th>판매처</th>
                <th>상품</th>
                <th className="text-right">수량</th>
                <th className="text-center">관리</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={orders.length > 0 ? 6 : 5}
                    className="manage-empty"
                  >
                    주문 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                orders.map((row) => {
                  const isEditing = editingId === row.id && draft;
                  const productInfo = findProduct(
                    isEditing ? draft.productId : row.productId,
                  );
                  const buyerInfo = findSeller(
                    isEditing ? draft.buyerId : row.buyerId,
                  );

                  return (
                    <tr key={row.id}>
                      <td>
                        {isEditing ? (
                          <input
                            type="date"
                            className="manage-cell-input"
                            value={draft.date}
                            onChange={(e) =>
                              setDraft({ ...draft, date: e.target.value })
                            }
                          />
                        ) : (
                          toDateInput(row.date)
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <select
                            className="manage-cell-select"
                            value={draft.buyerId}
                            onChange={(e) =>
                              setDraft({ ...draft, buyerId: e.target.value })
                            }
                          >
                            {buyerOptions}
                          </select>
                        ) : (
                          (buyerInfo?.name ?? "-")
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <select
                            className="manage-cell-select"
                            value={draft.productId}
                            onChange={(e) =>
                              setDraft({ ...draft, productId: e.target.value })
                            }
                          >
                            {productOptions}
                          </select>
                        ) : (
                          (prodInfo?.name ?? "-")
                        )}
                      </td>
                      <td className="text-right manage-qty-cell">
                        {isEditing ? (
                          <input
                            type="number"
                            min="1"
                            className="manage-cell-input manage-cell-input--num"
                            value={draft.qty}
                            onChange={(e) =>
                              setDraft({ ...draft, qty: e.target.value })
                            }
                          />
                        ) : (
                          `${Number(row.qty ?? 0).toLocaleString()}개`
                        )}
                      </td>
                      <td className="text-center">
                        <div className="manage-row-actions">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                className="manage-edit-btn"
                                onClick={() => saveEdit(row)}
                              >
                                저장
                              </button>
                              <button
                                type="button"
                                className="manage-cancel-btn"
                                onClick={resetEdit}
                              >
                                취소
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="manage-edit-btn"
                              onClick={() => startEdit(row)}
                            >
                              수정
                            </button>
                          )}
                          <button
                            type="button"
                            className="manage-delete-btn"
                            onClick={() => handleDelete(row.id)}
                          >
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default OrderManage;
