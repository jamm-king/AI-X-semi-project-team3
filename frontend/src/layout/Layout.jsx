import { useContext } from 'react';
import { AuthContext } from '../features/auth/AuthContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import './Layout.css'; // 통합 레이아웃 스타일 불러오기
import { Navigate, Outlet } from 'react-router-dom';

const Layout = () => {
  const { accessToken, loading } = useContext(AuthContext);

  if (loading) return null;
  if (!accessToken) return <Navigate to="/login" replace />;

  return (
    <div className="layout">
      {/* 좌측 사이드바 */}
      <div className="layout-sidebar">
        <Sidebar />
      </div>

      {/* 우측 본문(상단바 + 페이지 내용) */}
      <div className="layout-body">
        <Topbar />
        <main className="layout-main">
          <div className="layout-content">
            <Outlet /> {/* 페이지별 콘텐츠 렌더링 영역 */}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
