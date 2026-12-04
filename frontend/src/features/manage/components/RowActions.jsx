import React from "react";

const RowActions = ({ isEditing, onEdit, onSave, onCancel, onDelete }) => {
  return (
    <div className="manage-row-actions">
      {isEditing ? (
        <>
          <button type="button" className="manage-edit-btn" onClick={onSave}>
            저장
          </button>

          <button
            type="button"
            className="manage-cancel-btn"
            onClick={onCancel}
          >
            취소
          </button>
        </>
      ) : (
        <button type="button" className="manage-edit-btn" onClick={onEdit}>
          수정
        </button>
      )}

      {onDelete && (
        <button type="button" className="manage-delete-btn" onClick={onDelete}>
          삭제
        </button>
      )}
    </div>
  );
};

export default RowActions;
