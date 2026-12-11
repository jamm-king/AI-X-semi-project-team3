const ManageForm = ({ onSubmit, children, details, submitPlacement = "inline" }) => {
  const isFooter = submitPlacement === "footer";
  const actions = (
    <div className={isFooter ? "manage-actions manage-actions--footer" : "manage-actions"}>
      <button type="submit" className="manage-submit-btn">
        등록
      </button>
    </div>
  );

  return (
    <form className="manage-form-card" onSubmit={onSubmit}>
      <div className="manage-form-grid">
        {children}
        {!isFooter && actions}
      </div>
      {details}
      {isFooter && actions}
    </form>
  );
};

export default ManageForm;
