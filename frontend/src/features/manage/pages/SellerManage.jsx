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
import { fetchManageRows } from "../api/fetchManageList";

const EMPTY_SELLER_DATA = {
  sellers: [],
};

async function fetchSellerData(page, pageSize, selectedId) {
  const sellers = await fetchManageRows("/seller", page + 1, pageSize, selectedId);

  return { sellers };
}

const COLUMNS = [
  { key: "name", label: "매입처" },
  { key: "manager", label: "담당자" },
  { key: "phone", label: "연락처" },
  { key: "email", label: "이메일" },
  { key: "actions", label: "관리", className: "text-center" },
];

function buildSellerPayload({ name, manager, email, phone }) {
  const payload = {
    name,
    manager,
    email,
    phone,
  };
  return payload;
}

const SellerManage = ({ selectedId = null }) => {
  const fetchRows = useCallback(
    (page, pageSize) => fetchSellerData(page, pageSize, selectedId),
    [selectedId],
  );
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest, loading } =
    useManage({
      fetchData: fetchRows,
      emptyData: EMPTY_SELLER_DATA,
    });
  const { sellers } = items;

  // 행 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const { draft, startEdit, updateDraft, resetEdit, isEditing } = useRowEdit();

  // 상단 신규 등록 전용 폼 상태
  const [name, setName] = useState("");
  const [manager, setManager] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const handleCreate = async (e) => {
    e.preventDefault();
    const payload = buildSellerPayload({ name, manager, phone, email });
    if (!payload) {
      return setErrorMsg("매입처명을 올바르게 입력하세요.");
    }

    await execRequest(async () => {
      await api.post("/seller", payload);
      setName("");
      setManager("");
      setPhone("");
      setEmail("");
    }, "등록에 실패했습니다.");
  };

  // 행 '수정' 클릭 시 읽기 전용 -> 수정 상태로 전환
  const handleEdit = (row) => {
    setErrorMsg("");
    startEdit(row.id, {
      name: row.name,
      manager: row.manager ?? "",
      phone: row.phone ?? "",
      email: row.email ?? "",
    });
  };

  // 행 '저장' 클릭 시 수정 반영 (PUT /inbound)
  const saveEdit = async (row) => {
    if (!draft) return;
    const payload = buildSellerPayload(draft);
    if (!payload) {
      return setErrorMsg("매입처명을 올바르게 입력하세요.");
    }

    await execRequest(async () => {
      await api.put("/seller", { id: row.id, ...payload });
      resetEdit();
    }, "수정에 실패했습니다.");
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /inbound/{inboundId})
  const handleDelete = async (id) => {
    await execRequest(async () => {
      await api.delete(`/seller/${id}`);
      if (isEditing(id)) resetEdit();
    }, "삭제에 실패했습니다.");
  };

  return (
    <ManageLayout
      title="매입처 관리"
      description="매입처를 등록·수정·삭제한다"
      errorMsg={errorMsg}
    >
      <ManageForm onSubmit={handleCreate}>
        <FormField
          label="매입처명"
          htmlFor="seller-name"
          className="manage-field--wide"
        >
          <input
            id="seller-name"
            type="text"
            className="manage-input"
            placeholder="예: 한빛코스메틱"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>
        <FormField label="담당자" htmlFor="seller-manager" className="manage-field--narrow">
          <input
            id="seller-manager"
            type="text"
            className="manage-input"
            placeholder="예: 김민지"
            value={manager}
            onChange={(e) => setManager(e.target.value)}
          />
        </FormField>
        <FormField label="연락처" htmlFor="seller-phone">
          <input
            id="seller-phone"
            type="text"
            className="manage-input"
            placeholder="예: 010-1234-5678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </FormField>
        <FormField label="이메일" htmlFor="seller-email">
          <input
            id="seller-email"
            type="text"
            className="manage-input"
            placeholder="예: minji@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>
      </ManageForm>
      <ManageTable
        singleResult={selectedId !== null}
        loading={loading}
        title="매입처 목록"
        count={sellers.length}
        columns={COLUMNS}
        page={page}
        onPageChange={setPage}
        hasNext={sellers.length === pageSize}
        emptyMessage="등록된 매입처가 없습니다."
      >
        {sellers.map((row) => {
          const editing = isEditing(row.id);

          return (
            <tr key={row.id}>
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
                  <input
                    className="manage-cell-input"
                    value={draft.manager}
                    onChange={(e) => updateDraft("manager", e.target.value)}
                  />
                ) : (
                  (row.manager ?? "-")
                )}
              </td>
              <td>
                {editing ? (
                  <input
                    type="text"
                    className="manage-cell-input"
                    value={draft.phone}
                    onChange={(e) => updateDraft("phone", e.target.value)}
                  />
                ) : (
                  (row.phone ?? "-")
                )}
              </td>
              <td>
                {editing ? (
                  <input
                    type="text"
                    className="manage-cell-input"
                    value={draft.email}
                    onChange={(e) => updateDraft("email", e.target.value)}
                  />
                ) : (
                  (row.email ?? "-")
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

export default SellerManage;
