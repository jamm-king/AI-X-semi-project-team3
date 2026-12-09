import { useCallback, useState } from "react";
import { api } from "../../../api/axios"; // axios 인스턴스 (요청 인터셉터가 Access Token 자동 첨부)
import "../Manage.css"; // 공통 관리 페이지 스타일
import ManageLayout from "../components/ManageLayout";
import ManageForm from "../components/ManageForm";
import FormField from "../components/FormField";
import ManageTable from "../components/ManageTable";
import RowActions from "../components/RowActions";
import useManage from "../hooks/useManage";
import useRowEdit from "../hooks/useRowEdit";
import { fetchManageList, fetchManageRows } from "../api/fetchManageList";

const EMPTY_INBOUND_DATA = {
  inbounds: [],
  products: [],
  sellers: [],
};

async function fetchInboundData(page, pageSize, selectedId) {
  const [inbounds, products, sellers] = await Promise.all([
    fetchManageRows("/inbound", page + 1, pageSize, selectedId),
    fetchManageList("/product", 1, 100),
    fetchManageList("/seller", 1, 100),
  ]);

  return { inbounds: sortDesc(inbounds), products, sellers };
}

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort(
    (a, b) =>
      String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0),
  );
const COLUMNS = [
  { key: "date", label: "입고일" },
  { key: "code", label: "상품코드" },
  { key: "product", label: "상품명" },
  { key: "seller", label: "매입처" },
  { key: "qty", label: "수량", className: "text-right" },
  { key: "manage", label: "관리", className: "text-center" },
];

function buildInboundPayload({ date, productId, sellerId, qty }) {
  const payload = {
    date,
    productId: Number(productId),
    sellerId: Number(sellerId),
    qty: Number(qty),
  };
  const validNumbers = [payload.productId, payload.sellerId, payload.qty].every(
    value => Number.isSafeInteger(value) && value > 0,
  );
  return date && validNumbers ? payload : null;
}

const InboundManage = ({ selectedId = null }) => {
  const fetchRows = useCallback(
    (page, pageSize) => fetchInboundData(page, pageSize, selectedId),
    [selectedId],
  );
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest, loading } =
    useManage({
      fetchData: fetchRows,
      emptyData: EMPTY_INBOUND_DATA,
    });
  const { inbounds, products, sellers } = items;

  // 행 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const { draft, startEdit, updateDraft, resetEdit, isEditing } = useRowEdit();

  // 상단 신규 등록 전용 폼 상태
  const [date, setDate] = useState(today());
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedSellerId, setSelectedSellerId] = useState(null);
  const productId = selectedProductId ?? String(products[0]?.id ?? "");
  const sellerId = selectedSellerId ?? String(sellers[0]?.id ?? "");
  const [qty, setQty] = useState("");

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id));
  const findSeller = (id) => sellers.find((s) => Number(s.id) === Number(id));

  // 상단 폼: 신규 입고 등록 (POST /inbound)
  const handleCreate = async (e) => {
    e.preventDefault();
    const payload = buildInboundPayload({ date, productId, sellerId, qty });
    if (!payload) {
      return setErrorMsg("입고일, 상품, 매입처를 선택하고 수량을 양의 정수로 입력하세요.");
    }

    await execRequest(async () => {
      await api.post("/inbound", payload);
      setQty("");
    }, "등록에 실패했습니다.");
  };

  // 행 '수정' 클릭 시 읽기 전용 -> 수정 상태로 전환
  const handleEdit = (row) => {
    setErrorMsg("");
    startEdit(row.id, {
      date: toDateInput(row.date),
      productId: row.productId ?? row.product?.id ?? "",
      sellerId: row.sellerId ?? row.seller?.id ?? "",
      qty: row.qty ?? "",
    });
  };

  // 행 '저장' 클릭 시 수정 반영 (PUT /inbound)
  const saveEdit = async (row) => {
    if (!draft) return;
    const payload = buildInboundPayload(draft);
    if (!payload) {
      return setErrorMsg("입고일, 상품, 매입처를 선택하고 수량을 양의 정수로 입력하세요.");
    }

    await execRequest(async () => {
      await api.put("/inbound", { id: row.id, ...payload });
      resetEdit();
    }, "수정에 실패했습니다.");
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /inbound/{inboundId})
  const handleDelete = async (id) => {
    await execRequest(async () => {
      await api.delete(`/inbound/${id}`);
      if (isEditing(id)) resetEdit();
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

  return (
    <ManageLayout
      title="입고 관리"
      description="입고 내역을 등록·수정·삭제한다"
      errorMsg={errorMsg}
    >
      <ManageForm onSubmit={handleCreate}>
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
      </ManageForm>
      <ManageTable
        singleResult={selectedId !== null}
        loading={loading}
        title="입고 내역"
        count={inbounds.length}
        columns={COLUMNS}
        page={page}
        onPageChange={setPage}
        hasNext={inbounds.length === pageSize}
        emptyMessage="입고 내역이 없습니다."
      >
        {inbounds.map((row) => {
          const editing = isEditing(row.id);
          const prodInfo =
            findProduct(
              editing ? draft.productId : (row.productId ?? row.product?.id),
            ) || row.product;
          const sellInfo =
            findSeller(
              editing ? draft.sellerId : (row.sellerId ?? row.seller?.id),
            ) || row.seller;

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
              <td>{prodInfo?.code ?? "-"}</td>
              <td>
                {editing ? (
                  <select
                    className="manage-cell-select"
                    value={draft.productId}
                    onChange={(e) =>
                      updateDraft("productId", e.target.value)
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
                  {editing ? (
                    <select
                      className="manage-cell-select"
                      value={draft.sellerId}
                      onChange={(e) =>
                        updateDraft("sellerId", e.target.value)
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
                {editing ? (
                  <input
                    type="number"
                    min="1"
                    className="manage-cell-input manage-cell-input--num"
                    value={draft.qty}
                    onChange={(e) => updateDraft("qty", e.target.value)}
                  />
                ) : (
                  `${Number(row.qty ?? 0).toLocaleString()}개`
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

export default InboundManage;
