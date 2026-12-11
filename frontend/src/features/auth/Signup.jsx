import { useContext, useState } from 'react'
import { AuthContext } from './AuthContext'
import './Auth.css';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { auth } from '../../api/axios';

const Signup = () => {
  const { login, loading, accessToken } = useContext(AuthContext);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await auth.post("/signup", { email, password });
      alert("회원가입 성공\n로그인 후 대시보드로 이동합니다");
    } catch {
      alert("회원가입 실패");
      return;
    }
    try {
      await login(email, password);
      navigate("/dashboard", { replace: true })
    } catch {
      alert("가입은 완료됐지만 자동 로그인에 실패했습니다. 직접 로그인해 주세요.");
    }
  };

  if (loading) return null;
  if (accessToken) return <Navigate to="/dashboard" replace />;

  return (
    <main className="auth-page">
      <section className="banner">
        <div className="banner-top">
          <p>
            뷰티 경영 AI
          </p>
        </div>
        <div className="banner-main">
          <p>
            AI 뷰티 기업<br />
            경영 의사결정 시스템
          </p>
          <p style={{fontSize: 20, color: "#7C8798"}}>
            재고, 수요, 상품 데이터로<br />
            경영 판단을 돕습니다
          </p>
        </div>
      </section>
      <section className="login">
        <div className="login-body">
          <h2>회원가입</h2>
          <p>이메일 중복확인과 비밀번호 조건 확인 후 가입합니다</p>
          <div className="login-tab-section">
            <Link className="login-tab-deactive" to="/login">로그인</Link>
            <Link className="login-tab-active" to="/signup">회원가입</Link>
          </div>
          <form onSubmit={handleSubmit}>
            <label>이메일<br />
              <input type="email" name="email" maxLength={100} placeholder="newuser@company.com" onChange={(e) => setEmail(e.target.value)} value={email} required />
            </label><br />
            <label>비밀번호<br />
              <input type="password" name="password" minLength={4} maxLength={50} placeholder="4~50자" onChange={(e) => setPassword(e.target.value)} value={password} required />
            </label><br />
            <button type="submit" disabled={loading}>가입하기</button>
          </form>
        </div>
      </section>
    </main>
  )
}

export default Signup;
