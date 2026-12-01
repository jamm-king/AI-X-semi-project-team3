import React from 'react';
import Searchbar from './Searchbar';
import Upload from './Upload';

const Topbar = () => {
  return (
    <header className="topbar">
      {/* 상단바 좌측: 검색창 영역 */}
      <div className="topbar-left">
        <Searchbar />
      </div>

      {/* 상단바 우측: 업로드 액션 영역 */}
      <div className="topbar-right">
        <Upload />
      </div>
    </header>
  );
};

export default Topbar;