import { Link } from 'react-router-dom';

const Sidebar = () => {
  return (
    <nav className="sidebar">
      {/* 서비스 로고 및 부제목 */}
      <Link className="brand" to="/">
        <h1 className="logo">뷰티 경영 AI</h1>
        <p className="subtitle">경영 의사결정 시스템</p>
      </Link>

      {/* 현황 및 예측 메뉴 */}
      <div className="nav-category">
        <p className="nav-category-title">현황, 예측</p>
        <Link className="nav-tab" to="/dashboard">대시보드</Link>
        <Link className="nav-tab" to="/simulation">재고 시뮬레이션</Link>
      </div>

      {/* 상품, 입출고, 주문 메뉴 */}
      <div className="nav-category">
        <p className="nav-category-title">상품, 입출고, 주문</p>
        <Link className="nav-tab" to="/products">상품 관리</Link>
        <Link className="nav-tab" to="/inbounds">입고 관리</Link>
        <Link className="nav-tab" to="/outbounds">출고 관리</Link>
        <Link className="nav-tab" to="/orders">주문 관리</Link>
      </div>

      {/* 고객(매입처/판매처) 메뉴 */}
      <div className="nav-category">
        <p className="nav-category-title">고객</p>
        <Link className="nav-tab" to="/sellers">매입처 관리</Link>
        <Link className="nav-tab" to="/buyers">판매처 관리</Link>
      </div>
    </nav>
  );
};

export default Sidebar;