import React from "react";
import Pagination from "./Pagination";

const ManageTable = ({
  title,
  count,
  columns,
  page,
  onPageChange,
  hasNext,
  emptyMessage = "조회 내역이 없습니다.",
  children,
}) => {
  return (
    <div className="manage-list-card">
      <div className="manage-list-header">
        <div>
          <h3 className="manage-list-title">{title}</h3>
          <span className="manage-list-count">{count}건</span>
        </div>

        <Pagination page={page} onPageChange={onPageChange} hasNext={hasNext} />
      </div>

      <div className="manage-table-wrap">
        <table className="manage-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={column.className}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {count === 0 ? (
              <tr>
                <td colSpan={columns.length} className="manage-empty">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ManageTable;
