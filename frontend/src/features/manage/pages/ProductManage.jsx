import { useCallback, useEffect, useRef, useState } from "react";
import { api, API_BASE_URL } from "../../../api/axios";
import "../Manage.css";
import ManageLayout from "../components/ManageLayout";
import ManageForm from "../components/ManageForm";
import FormField from "../components/FormField";
import ManageTable from "../components/ManageTable";
import RowActions from "../components/RowActions";
import useManage from "../hooks/useManage";
import useRowEdit from "../hooks/useRowEdit";
import { fetchManageRows } from "../api/fetchManageList";

const EMPTY_DATA = { products: [] };

function resolveImageUrl(image) {
  const apiUrl = new URL(API_BASE_URL || "/", window.location.origin);
  return new URL(image, apiUrl).href;
}
const CATEGORIES = ["토너", "클렌져", "선케어", "미스트", "크림", "소모품", "건강기능식품", "마스크팩", "에센스"];

const COLUMNS = [
  { key: "이미지", label: "이미지" },
  { key: "상품코드", label: "상품코드" },
  { key: "상품명", label: "상품명" },
  { key: "카테고리", label: "카테고리" },
  { key: "현재 재고", label: "현재 재고", className: "text-right" },
  { key: "관리", label: "관리", className: "text-center" },
];

async function fetchData(page, pageSize, selectedId) {
  const products = await fetchManageRows("/product", page + 1, pageSize, selectedId);
  return { products };
}

const ProductManage = ({ selectedId = null }) => {
  const fetchRows = useCallback(
    (page, pageSize) => fetchData(page, pageSize, selectedId),
    [selectedId],
  );
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest, loading } =
    useManage({ fetchData: fetchRows, emptyData: EMPTY_DATA });
  const { products } = items;
  const { draft, startEdit, updateDraft, resetEdit, isEditing, setDraft } =
    useRowEdit();
  const createFileRef = useRef(null); // 상단 신규 등록용 로컬 파일 선택 ref
  const editFileRef = useRef(null); // 행 직접 수정용 로컬 파일 선택 ref

  // 상단 신규 등록 폼 상태 (등록 전용)
  const [productCode, setProductCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");


  const resetCreateForm = () => {
    setProductCode("");
    setName("");
    setCategory(CATEGORIES[0]);
    setImageFile(null);
    setImagePreview("");
    if (createFileRef.current) createFileRef.current.value = "";
  };

  // 상단 폼: 로컬 이미지 파일 선택
  const handleCreateFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  // 상단 폼: 신규 상품 등록 (POST /product)
  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!productCode.trim() || !name.trim() || !category) {
      return setErrorMsg("상품코드, 상품명, 카테고리를 입력하세요.");
    }

    const payload = {
      product_code: productCode.trim(),
      name: name.trim(),
      category,
      image: imagePreview || null,
    };

    await execRequest(async () => {
      const body = imageFile
        ? (() => {
            const fd = new FormData();
            fd.append("product_code", payload.product_code);
            fd.append("name", payload.name);
            fd.append("category", payload.category);
            fd.append("image", imageFile);
            return fd;
          })()
        : payload;
      await api.post("/product", body);
      resetCreateForm();
    }, "상품 등록에 실패했습니다.");
  };

  // 행 '수정' 클릭 시 해당 행을 직접 수정 모드로 전환
  const handleEdit = (row) => {
    setErrorMsg("");
    startEdit(row.id, {
      product_code: row.product_code ?? row.code ?? "",
      name: row.name ?? "",
      category: row.category || CATEGORIES[0],
      image: row.image ?? "",
      file: null,
    });
  };

  // 수정 중인 행의 로컬 이미지 파일 변경
  const handleEditFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const image = URL.createObjectURL(file);
    setDraft((prev) => ({ ...prev, file, image }));
  };

  // 수정 중인 행의 '저장' 클릭 시 수정 반영 (PUT /product)
  const saveEdit = async (row) => {
    if (!draft) return;
    setErrorMsg("");
    if (!draft.product_code.trim() || !draft.name.trim() || !draft.category) {
      return setErrorMsg("수정할 상품코드, 상품명, 카테고리를 확인하세요.");
    }

    const payload = {
      id: row.id,
      product_code: draft.product_code.trim(),
      name: draft.name.trim(),
      category: draft.category,
      image: draft.image || null,
    };

    await execRequest(async () => {
      const body = draft.file
        ? (() => {
            const fd = new FormData();
            fd.append("id", String(row.id));
            fd.append("product_code", payload.product_code);
            fd.append("name", payload.name);
            fd.append("category", payload.category);
            fd.append("image", draft.file);
            return fd;
          })()
        : payload;
      await api.put("/product", body);
      finishEdit();
    }, "상품 수정에 실패했습니다.");
  };

  // 행 '삭제' 클릭 시 상품 삭제 (DELETE /product/{productId})
  const handleDelete = async (id) => {
    setErrorMsg("");
    await execRequest(async () => {
      await api.delete(`/product/${id}`);
      if (isEditing(id)) finishEdit();
    }, "상품 삭제에 실패했습니다.");
  };

  function finishEdit() {
    if (editFileRef.current) editFileRef.current.value = "";
    resetEdit();
  }

  useEffect(
    () => () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview],
  );

  const editPreview = draft?.file ? draft.image : null;
  useEffect(
    () => () => {
      if (editPreview) URL.revokeObjectURL(editPreview);
    },
    [editPreview],
  );

  return (
    <ManageLayout
      title="상품 관리"
      description="상품을 등록·조회·수정·삭제한다. 현재 재고는 입고·출고 내역으로 자동 계산된다."
      errorMsg={errorMsg}
    >
      <ManageForm onSubmit={handleCreate}>
        <FormField label="이미지 (선택)" htmlFor="product-image">
          <div className="manage-img-picker">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="상품 미리보기"
                className="manage-thumb"
              />
            ) : (
              <span className="manage-thumb-placeholder">사진</span>
            )}
            <button
              type="button"
              className="manage-file-btn"
              onClick={() => createFileRef.current?.click()}
            >
              이미지 선택
            </button>
            <input
              id="product-image"
              ref={createFileRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleCreateFile}
            />
          </div>
        </FormField>

        <FormField label="상품코드" htmlFor="product-code">
          <input
            id="product-code"
            type="text"
            className="manage-input"
            placeholder="예: PRD-005"
            value={productCode}
            onChange={(e) => setProductCode(e.target.value)}
          />
        </FormField>

        <FormField
          label="상품명"
          htmlFor="product-name"
          className="manage-field--wide"
        >
          <input
            id="product-name"
            type="text"
            className="manage-input"
            placeholder="예: 콜라겐 탄력 아이크림"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField label="카테고리" htmlFor="product-category">
          <select
            id="product-category"
            className="manage-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </FormField>
      </ManageForm>
      <ManageTable
        singleResult={selectedId !== null}
        loading={loading}
        title="상품 목록"
        columns={COLUMNS}
        count={products.length}
        page={page}
        onPageChange={setPage}
        hasNext={products.length === pageSize}
        emptyMessage="등록된 상품이 없습니다."
      >
        {products.map((row) => {
          const editing = isEditing(row.id);
          const codeText = row.product_code ?? row.code ?? "-";
          const stockQty = row.product_qty ?? row.qty ?? 0;

          return (
            <tr key={row.id}>
              <td>
                {editing ? (
                  <div className="manage-img-picker">
                    {draft.image ? (
                      <img
                        src={resolveImageUrl(draft.image)}
                        alt="수정 미리보기"
                        className="manage-thumb"
                      />
                    ) : (
                      <span className="manage-thumb-placeholder">사진</span>
                    )}
                    <button
                      type="button"
                      className="manage-file-btn"
                      onClick={() => editFileRef.current?.click()}
                    >
                      변경
                    </button>
                    <input
                      ref={editFileRef}
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={handleEditFile}
                    />
                  </div>
                ) : row.image ? (
                  <img
                    src={resolveImageUrl(row.image)}
                    alt={row.name}
                    className="manage-thumb"
                  />
                ) : (
                  <span className="manage-thumb-placeholder">사진</span>
                )}
              </td>

              <td>
                {editing ? (
                  <input
                    type="text"
                    className="manage-cell-input"
                    value={draft.product_code}
                    onChange={(e) =>
                      updateDraft("product_code", e.target.value)
                    }
                  />
                ) : (
                  codeText
                )}
              </td>

              <td>
                {editing ? (
                  <input
                    type="text"
                    className="manage-cell-input"
                    value={draft.name}
                    onChange={(e) => updateDraft("name", e.target.value)}
                  />
                ) : (
                  row.name
                )}
              </td>

              <td>
                {editing ? (
                  <select
                    className="manage-cell-select"
                    value={draft.category}
                    onChange={(e) => updateDraft("category", e.target.value)}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                ) : (
                  row.category || "-"
                )}
              </td>

              <td className="text-right manage-qty-cell">
                {Number(stockQty).toLocaleString()}개
              </td>

              <td className="text-center">
                <RowActions
                  isEditing={editing}
                  onEdit={() => handleEdit(row)}
                  onSave={() => saveEdit(row)}
                  onCancel={finishEdit}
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

export default ProductManage;
