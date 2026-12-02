import React, { useState } from 'react';
import Searchbar from './Searchbar';
import Upload from './Upload';

const Topbar = () => {
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  return (
    <header className="topbar">
      {/* 상단바 좌측: 검색창 영역 */}
      <div className="topbar-left">
        <Searchbar />
      </div>
      {/* 상단바 우측: 업로드 액션 영역 */}
      <button className="topbar-right upload" onClick={()=>{setIsUploadOpen(true)}}>데이터 업로드</button>
      {isUploadOpen && (
        <Upload onClose={()=>setIsUploadOpen(false)} />
      )}
    </header>
  );
};

export default Topbar;