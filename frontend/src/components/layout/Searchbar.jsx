import React from 'react';

const Searchbar = () => {
  return (
    <div className="searchbar">
      {/* 검색어 입력창 */}
      <input
        type="text"
        className="searchbar-input"
        placeholder="검색어를 입력하세요..."
      />
    </div>
  );
};

export default Searchbar;