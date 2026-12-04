import React from "react";

const FormField = ({ label, htmlFor, className, children }) => {
  return (
    <div className={`manage-field ${className}`}>
      <label className="manage-label" htmlFor={htmlFor}>
        {label}
      </label>

      {children}
    </div>
  );
};

export default FormField;
