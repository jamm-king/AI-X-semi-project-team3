import { useContext, useState } from 'react';
import { AuthContext } from '../features/auth/AuthContext';
import Searchbar from './Searchbar';
import Upload from '../features/upload/Upload';

const Topbar = () => {
  const { logout } = useContext(AuthContext);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      alert('서버에 로그아웃 요청을 보내지 못했습니다. 새로고침하면 다시 로그인될 수 있습니다.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <Searchbar />
      </div>
      <div className="topbar-right">
        <button type="button" onClick={() => setIsUploadOpen(true)}>
          데이터 업로드
        </button>
        <button type="button" onClick={handleLogout} disabled={isLoggingOut}>
          {isLoggingOut ? '로그아웃 중…' : '로그아웃'}
        </button>
      </div>
      {isUploadOpen && (
        <Upload onClose={()=>setIsUploadOpen(false)} />
      )}
    </header>
  );
};

export default Topbar;
