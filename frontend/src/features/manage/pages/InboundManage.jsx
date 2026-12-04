import { useState } from "react";
import { api } from "../../../api/axios"; // axios 인스턴스 (요청 인터셉터가 Access Token 자동 첨부)
import "../Manage.css"; // 공통 관리 페이지 스타일
import ManageLayout from "../components/ManageLayout";
import ManageForm from "../components/ManageForm";
import FormField from "../components/FormField";
import ManageTable from "../components/ManageTable";
import RowActions from "../components/RowActions";
import useManage from "../hooks/useManage";

const EMPTY_INBOUND_DATA = {
  inbounds: [],
  products: [],
  sellers: [],
};

async function fetchInboundData(page, pageSize) {
  const [inbRes, prodRes, sellRes] = await Promise.all([
    api.get("/inbound", { params: { page, size: pageSize } }),
    api.get("/product", { params: { page: 0, size: 100 } }),
    api.get("/seller", { params: { page: 0, size: 100 } }),
  ]);

  if (![inbRes.data, prodRes.data, sellRes.data].every(Array.isArray)) {
    throw new Error("입고 조회 응답 형식이 올바르지 않습니다.");
  }
  return {
    inbounds: sortDesc(inbRes.data),
    products: prodRes.data,
    sellers: sellRes.data,
  };
}

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort(
    (a, b) =>
      String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0),
  );
const isValidInput = (d, pId, q) =>
  Boolean(d) && Boolean(pId) && Number.isFinite(Number(q)) && Number(q) > 0;

const InboundManage = () => {
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest } =
    useManage({
      fetchData: fetchInboundData,
      emptyData: EMPTY_INBOUND_DATA,
    });
  const { inbounds, products, sellers } = items;

  // 행 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  // 상단 신규 등록 전용 폼 상태
  const [date, setDate] = useState(today());
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedSellerId, setSelectedSellerId] = useState(null);
  const productId = selectedProductId ?? String(products[0]?.id ?? "");
  const sellerId = selectedSellerId ?? String(sellers[0]?.id ?? "");
  const [qty, setQty] = useState("");

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id));
  const findSeller = (id) => sellers.find((s) => Number(s.id) === Number(id));
  const resetEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  // 상단 폼: 신규 입고 등록 (POST /inbound)
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isValidInput(date, productId, qty)) {
      return setErrorMsg("입고일, 상품, 수량을 올바르게 입력하세요.");
    }
    const payload = { date, productId, sellerId, qty };

    await execRequest(async () => {
      await api.post("/inbound", { data: payload });
      setQty("");
    }, "등록에 실패했습니다.");
  };

  // 행 '수정' 클릭 시 읽기 전용 -> 수정 상태로 전환
  const startEdit = (row) => {
    setErrorMsg("");
    setEditingId(row.id);
    setDraft({
      date: row.date,
      productId: row.productId,
      sellerId: row.sellerId,
      qty: row.qty,
    });
  };

  // 행 '저장' 클릭 시 수정 반영 (PUT /inbound)
  const saveEdit = async (row) => {
    if (!draft) return;
    if (!isValidInput(draft.date, draft.productId, draft.qty)) {
      return setErrorMsg("수정할 값을 확인하세요.");
    }
    const payload = {
      id: row.id,
      date: draft.date,
      productId: draft.productId,
      sellerId: draft.sellerId,
      qty: draft.qty,
    };

    await execRequest(async () => {
      await api.put("/inbound", { data: payload });
      resetEdit();
    }, "수정에 실패했습니다.");
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /inbound/{inboundId})
  const handleDelete = async (id) => {
    await execRequest(async () => {
      await api.delete(`/inbound/${id}`);
      if (editingId === id) resetEdit();
    }, "삭제에 실패했습니다.");
  };

  const productOptions = products.map((p) => (
    <option key={p.id} value={p.id}>
      {p.code ? `${p.code} ${p.name}` : p.name}
    </option>
  ));
  const sellerOptions = sellers.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name}
    </option>
  ));

  const columns = [
    { key: "date", label: "입고일" },
    { key: "code", label: "상품코드" },
    { key: "product", label: "상품명" },
    { key: "seller", label: "매입처" },
    { key: "qty", label: "수량", className: "text-right" },
    { key: "manage", label: "관리", className: "text-center" },
  ];

  return (
    <ManageLayout
      title="입고 관리"
      description="입고 내역을 등록·수정·삭제한다"
      errorMsg={errorMsg}
    >
      <ManageForm onSubmit={handleCreate}>
        <div className="manage-form-grid">
          <FormField label="입고일" htmlFor="inbound-date">
            <input
              id="inbound-date"
              type="date"
              className="manage-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>
          <FormField
            label="상품"
            htmlFor="inbound-product"
            className="manage-field--wide"
          >
            <select
              id="inbound-product"
              className="manage-select"
              value={productId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              <option value="">상품 선택</option>
              {productOptions}
            </select>
          </FormField>
          <FormField label="매입처" htmlFor="inbound-seller">
            <select
              id="inbound-seller"
              className="manage-select"
              value={sellerId}
              onChange={(e) => setSelectedSellerId(e.target.value)}
            >
              {sellerOptions}
            </select>
          </FormField>
          <FormField
            label="수량"
            htmlFor="inbound-qty"
            className="manage-field--narrow"
          >
            <input
              id="inbound-qty"
              type="number"
              min="1"
              className="manage-input"
              placeholder="200"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </FormField>
        </div>
      </ManageForm>
      <ManageTable
        title="입고 내역"
        count={inbounds.length}
        columns={columns}
        page={page}
        onPageChange={setPage}
        hasNext={inbounds.length === pageSize}
        emptyMessage="입고 내역이 없습니다."
      >
        {inbounds.map((row) => {
          const isEditing = editingId === row.id && draft;
          const prodInfo =
            findProduct(
              isEditing ? draft.productId : (row.productId ?? row.product?.id),
            ) || row.product;
          const sellInfo =
            findSeller(
              isEditing ? draft.sellerId : (row.sellerId ?? row.seller?.id),
            ) || row.seller;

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
              <td>{prodInfo?.code ?? "-"}</td>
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
              {
                <td>
                  {isEditing ? (
                    <select
                      className="manage-cell-select"
                      value={draft.sellerId}
                      onChange={(e) =>
                        setDraft({ ...draft, sellerId: e.target.value })
                      }
                    >
                      {sellerOptions}
                    </select>
                  ) : (
                    (sellInfo?.name ?? "-")
                  )}
                </td>
              }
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
                <RowActions
                  isEditing={isEditing}
                  onEdit={() => startEdit(row)}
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

export default InboundManage;
