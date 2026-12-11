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

const EMPTY_BUYER_DATA = {
  buyers: [],
};

async function fetchBuyerData(page, pageSize, selectedId) {
  const buyers = await fetchManageRows("/buyer", page + 1, pageSize, selectedId);

  return { buyers };
}

const COLUMNS = [
  { key: "name", label: "판매처" },
  { key: "manager", label: "담당자" },
  { key: "phone", label: "연락처" },
  { key: "email", label: "이메일" },
  { key: "actions", label: "관리", className: "text-center" },
];

function buildBuyerPayload({ name, manager, email, phone }) {
  const payload = {
    name,
    manager,
    email,
    phone,
  };
  return payload;
}

const BuyerManage = ({ selectedId = null }) => {
  const fetchRows = useCallback(
    (page, pageSize) => fetchBuyerData(page, pageSize, selectedId),
    [selectedId],
  );
  const { items, page, setPage, pageSize, errorMsg, setErrorMsg, execRequest, loading } =
    useManage({
      fetchData: fetchRows,
      emptyData: EMPTY_BUYER_DATA,
    });
  const { buyers } = items;

  // 행 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const { draft, startEdit, updateDraft, resetEdit, isEditing } = useRowEdit();

  // 상단 신규 등록 전용 폼 상태
  const [name, setName] = useState("");
  const [manager, setManager] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const handleCreate = async (e) => {
    e.preventDefault();
    const payload = buildBuyerPayload({ name, manager, phone, email });
    if (!payload) {
      return setErrorMsg("판매처명 올바르게 입력하세요.");
    }

    await execRequest(async () => {
      await api.post("/buyer", payload);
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
    const payload = buildBuyerPayload(draft);
    if (!payload) {
      return setErrorMsg("판매처명 올바르게 입력하세요.");
    }

    await execRequest(async () => {
      await api.put("/buyer", { id: row.id, ...payload });
      resetEdit();
    }, "수정에 실패했습니다.");
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /inbound/{inboundId})
  const handleDelete = async (id) => {
    await execRequest(async () => {
      await api.delete(`/buyer/${id}`);
      if (isEditing(id)) resetEdit();
    }, "삭제에 실패했습니다.");
  };

  return (
    <ManageLayout
      title="판매처 관리"
      description="판매처를 등록·수정·삭제한다"
      errorMsg={errorMsg}
    >
      <ManageForm onSubmit={handleCreate}>
        <FormField
          label="판매처명"
          htmlFor="buyer-name"
          className="manage-field--wide"
        >
          <input
            id="buyer-name"
            type="text"
            className="manage-input"
            placeholder="예: 뷰티스토어"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>
        <FormField label="담당자" htmlFor="buyer-manager" className="manage-field--narrow">
          <input
            id="buyer-manager"
            type="text"
            className="manage-input"
            placeholder="예: 김민지"
            value={manager}
            onChange={(e) => setManager(e.target.value)}
          />
        </FormField>
        <FormField label="연락처" htmlFor="buyer-phone">
          <input
            id="buyer-phone"
            type="text"
            className="manage-input"
            placeholder="예: 010-1234-5678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </FormField>
        <FormField label="이메일" htmlFor="buyer-email">
          <input
            id="buyer-email"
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
        title="판매처 목록"
        count={buyers.length}
        columns={COLUMNS}
        page={page}
        onPageChange={setPage}
        hasNext={buyers.length === pageSize}
        emptyMessage="등록된 판매처가 없습니다."
      >
        {buyers.map((row) => {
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

export default BuyerManage;
