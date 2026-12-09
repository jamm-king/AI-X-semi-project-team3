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
import { fetchManageList, fetchManageRows } from "../api/fetchManageList";

const SALE = "판매";
const OTHER = "판매 외 출고";

const EMPTY_DATA = { outbounds: [], products: [], buyers: [] };
const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort(
    (a, b) =>
      String(b.date ?? b.outbound_date).localeCompare(
        String(a.date ?? a.outbound_date),
      ) || (b.id || 0) - (a.id || 0),
  );

const COLUMNS = [
  { key: "출고일", label: "출고일" },
  { key: "구분", label: "구분" },
  { key: "상품명", label: "상품명" },
  { key: "판매처", label: "판매처" },
  { key: "수량", label: "수량", className: "text-right" },
  { key: "관리", label: "관리", className: "text-center" },
];

async function fetchData(page, pageSize, selectedId) {
  const [outbounds, products, buyers] = await Promise.all([
    fetchManageRows("/outbound", page + 1, pageSize, selectedId),
    fetchManageList("/product", 1, 100),
    fetchManageList("/buyer", 1, 100),
  ]);
  return { outbounds: sortDesc(outbounds), products, buyers };
}

const OutboundManage = ({ selectedId = null }) => {
  const fetchRows = useCallback(
    (page, pageSize) => fetchData(page, pageSize, selectedId),
    [selectedId],
  );
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest, loading } =
    useManage({ fetchData: fetchRows, emptyData: EMPTY_DATA });
  const { outbounds, products, buyers } = items;
  console.log(outbounds);
  const { draft, startEdit, updateDraft, resetEdit, isEditing, setDraft } =
    useRowEdit();
  // 상단 신규 등록 폼 상태
  const [date, setDate] = useState(today());
  const [type, setType] = useState(SALE);
  const [selectedProduct, setProductId] = useState(null);
  const productId = selectedProduct ?? String(products[0]?.id ?? "");
  const [selectedBuyer, setBuyerId] = useState(null);
  const buyerId = selectedBuyer ?? String(buyers[0]?.id ?? "");
  const [qty, setQty] = useState("");

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id));
  const findBuyer = (id) =>
    id ? buyers.find((b) => Number(b.id) === Number(id)) || null : null;
  // 구분 변경 시 판매 외 출고(OTHER)일 때 고객 선택 비활성화 및 초기화
  const handleTypeChange = (nextType) => {
    setType(nextType);
    if (nextType === OTHER) {
      setBuyerId("");
    } else if (!buyerId && buyers[0]) {
      setBuyerId(String(buyers[0].id));
    }
  };

  // 상단 폼: 출고 내역 등록 (POST /outbound)
  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const numQty = Number(qty);
    if (
      !date ||
      !type ||
      !productId ||
      !Number.isFinite(numQty) ||
      numQty <= 0
    ) {
      return setErrorMsg("출고일, 구분, 상품, 수량을 올바르게 입력하세요.");
    }
    if (type === SALE && !buyerId) {
      return setErrorMsg("판매 출고 시 고객을 선택하세요.");
    }

    const prodId = Number(productId);
    const resolvedBuyerId = type === SALE ? Number(buyerId) : null;
    const payload = {
      outbound_date: `${date}T00:00:00`,
      type: type === SALE ? "SALE" : "OTHER",
      product_id: prodId,
      buyer_id: resolvedBuyerId,
      outbound_qty: numQty,
    };

    await execRequest(async () => {
      await api.post("/outbound", payload);
      setQty("");
    }, "출고 등록에 실패했습니다.");
  };

  // 행 '수정' 클릭 시 해당 행을 편집 모드로 전환
  const handleEdit = (row) => {
    setErrorMsg("");
    const rowType = row.type ?? SALE;
    startEdit(row.id, {
      date: toDateInput(row.date || row.outbound_date),
      type: rowType,
      productId: String(
        row.productId ?? row.product_id ?? row.product?.id ?? "",
      ),
      buyerId:
        rowType === SALE
          ? String(
              row.buyerId ??
                row.buyer_id ??
                row.buyer?.id ??
                buyers[0]?.id ??
                "",
            )
          : "",
      qty: String(row.qty ?? row.outbound_qty ?? ""),
    });
  };

  // 행 편집 중 구분 변경 처리
  const handleDraftTypeChange = (nextType) => {
    setDraft((prev) => ({
      ...prev,
      type: nextType,
      buyerId:
        nextType === SALE ? prev.buyerId || String(buyers[0]?.id ?? "") : "",
    }));
  };

  // 행 '저장' 클릭 시 수정 반영 (PUT /outbound)
  const saveEdit = async (row) => {
    if (!draft) return;
    setErrorMsg("");

    const numQty = Number(draft.qty);
    const prodId = Number(draft.productId);
    if (
      !draft.date ||
      !draft.type ||
      !prodId ||
      !Number.isFinite(numQty) ||
      numQty <= 0
    ) {
      return setErrorMsg("수정할 값을 확인하세요.");
    }
    if (draft.type === SALE && !draft.buyerId) {
      return setErrorMsg("판매 출고 시 고객을 선택하세요.");
    }

    const resolvedBuyerId =
      draft.type === SALE ? Number(draft.buyerId) : null;
    const payload = {
      id: row.id,
      outbound_date: `${draft.date}T00:00:00`,
      type: draft.type === SALE ? "SALE" : "OTHER",
      product_id: prodId,
      buyer_id: resolvedBuyerId,
      outbound_qty: numQty,
    };

    await execRequest(async () => {
      await api.put("/outbound", payload);
      resetEdit();
    }, "출고 수정에 실패했습니다.");
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /outbound/{outboundId})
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
      <ManageForm onSubmit={handleCreate}>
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
            onChange={(e) => handleTypeChange(e.target.value)}
          >
            <option value={SALE}>판매</option>
            <option value={OTHER}>판매 외 출고</option>
          </select>
        </FormField>

        <FormField
          label="상품"
          htmlFor="outbound-product"
          className="manage-field--wide"
        >
          <select
            id="outbound-product"
            className="manage-select"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code ? `${p.code} ${p.name}` : p.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="고객 (판매일 때)" htmlFor="outbound-buyer">
          <select
            id="outbound-buyer"
            className="manage-select"
            value={buyerId}
            disabled={type !== SALE}
            onChange={(e) => setBuyerId(e.target.value)}
          >
            {type !== SALE ? (
              <option value="">해당 없음</option>
            ) : (
              buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))
            )}
          </select>
        </FormField>

        <FormField
          label="수량 (개)"
          htmlFor="outbound-qty"
          className="manage-field--narrow"
        >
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
          const activeType = editing ? draft.type : row.type ?? SALE;
          const prodInfo =
            findProduct(
              editing
                ? draft.productId
                : (row.productId ?? row.product_id ?? row.product?.id),
            ) || row.product;
          const buyerInfo =
            activeType === SALE
              ? findBuyer(
                  editing
                    ? draft.buyerId
                    : (row.buyerId ?? row.buyer_id ?? row.buyer?.id),
                ) || row.buyer
              : null;
          const displayQty = row.qty ?? row.outbound_qty ?? 0;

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
                  toDateInput(row.date || row.outbound_date)
                )}
              </td>

              <td>
                {editing ? (
                  <select
                    className="manage-cell-select"
                    value={draft.type}
                    onChange={(e) => handleDraftTypeChange(e.target.value)}
                  >
                    <option value={SALE}>판매</option>
                    <option value={OTHER}>판매 외 출고</option>
                  </select>
                ) : (
                  renderTypeBadge(activeType)
                )}
              </td>

              <td>
                {editing ? (
                  <select
                    className="manage-cell-select"
                    value={draft.productId}
                    onChange={(e) => updateDraft("productId", e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code ? `${p.code} ${p.name}` : p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  (prodInfo?.name ?? "-")
                )}
              </td>

              <td>
                {editing ? (
                  <select
                    className="manage-cell-select"
                    value={draft.buyerId}
                    disabled={draft.type !== SALE}
                    onChange={(e) => updateDraft("buyerId", e.target.value)}
                  >
                    {draft.type !== SALE ? (
                      <option value="">—</option>
                    ) : (
                      buyers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))
                    )}
                  </select>
                ) : (
                  (buyerInfo?.name ?? "—")
                )}
              </td>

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
                  `${Number(displayQty).toLocaleString()}개`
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
