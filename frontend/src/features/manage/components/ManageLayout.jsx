import React from "react";

const ManageLayout = ({ title, description, errorMsg, children }) => {
  return (
    <section className="manage-page">
      <div className="manage-header">
        <h2 className="manage-title">{title}</h2>
        <p className="manage-desc">{description}</p>
      </div>

      {errorMsg && <div className="manage-alert">{errorMsg}</div>}

      {children}
    </section>
  );
};

export default ManageLayout;
