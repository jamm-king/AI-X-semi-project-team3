import React from "react";

const Pagination = ({ page, onPageChange, hasNext }) => {
  return (
    <div className="manage-pagination">
      <button
        type="button"
        className="manage-page-btn"
        disabled={page === 0}
        onClick={() => onPageChange(page - 1)}
      >
        이전
      </button>
      <span className="manage-page-info">{page + 1} 페이지</span>
      <button
        type="button"
        className="manage-page-btn"
        disabled={!hasNext}
        onClick={() => onPageChange(page + 1)}
      >
        다음
      </button>
    </div>
  );
};

export default Pagination;
