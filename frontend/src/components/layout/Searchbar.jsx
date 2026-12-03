import React from 'react';

const Searchbar = () => {
  return (
    <div className="searchbar">
      {/* 검색어 입력창 */}
      <input
        type="text"
        className="searchbar-input"
        placeholder="상품, 고객, 주문, 입출고 내역 검색"
      />
    </div>
  );
};

export default Searchbar;