import React from "react";

const ManageForm = ({ onSubmit, children }) => {
  return (
    <form className="manage-form-card" onSubmit={onSubmit}>
      {children}

      <div className="manage-actions">
        <button type="submit" className="manage-submit-btn">
          등록
        </button>
      </div>
    </form>
  );
};

export default ManageForm;
