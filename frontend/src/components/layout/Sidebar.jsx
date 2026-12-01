import React from 'react';

const Sidebar = () => {
  return (
    <nav className="sidebar">
      {/* 서비스 로고 및 부제목 */}
      <a className="brand" href="/">
        <h1 className="logo">뷰티 경영 AI</h1>
        <p className="subtitle">경영 의사결정 시스템</p>
      </a>

      {/* 현황 및 예측 메뉴 */}
      <div className="nav-category">
        <p className="nav-category-title">현황, 예측</p>
        <a className="nav-tab" href="/dashboard">대시보드</a>
        <a className="nav-tab" href="/simulation">재고 시뮬레이션</a>
      </div>

      {/* 상품, 입출고, 주문 메뉴 */}
      <div className="nav-category">
        <p className="nav-category-title">상품, 입출고, 주문</p>
        <a className="nav-tab" href="/products">상품 관리</a>
        <a className="nav-tab" href="/inbounds">입고 관리</a>
        <a className="nav-tab" href="/outbounds">출고 관리</a>
        <a className="nav-tab" href="/orders">주문 관리</a>
      </div>

      {/* 고객(매입처/판매처) 메뉴 */}
      <div className="nav-category">
        <p className="nav-category-title">고객</p>
        <a className="nav-tab" href="/sellers">매입처 관리</a>
        <a className="nav-tab" href="/buyers">판매처 관리</a>
      </div>
    </nav>
  );
};

export default Sidebar;