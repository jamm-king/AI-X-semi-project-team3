import React, { useContext, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import './Login.css';
import { Link } from 'react-router-dom';

const Login = () => {
  const { login } = useContext(AuthContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await login(email, password);
      alert("로그인 성공");
    } catch(error) {
      alert("로그인 실패");
    }
  };

  return (
    <main>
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
          <h2>로그인</h2>
          <p>이메일과 비밀번호를 입력하세요</p>
          <div className="login-tab-section">
            <Link className="login-tab-active" to="/login">로그인</Link>
            <Link className="login-tab-deactive" to="/signup">회원가입</Link>
          </div>
          <form onSubmit={handleSubmit}>
            <label>이메일<br />
              <input type="text" id="email" name="email" placeholder="name@company.com" onChange={(e)=>{setEmail(e.value)}} value={email} />
            </label><br />
            <label>비밀번호<br />
              <input type="password" id="password" name="password" placeholder="비밀번호 입력" onChange={(e)=>{setPassword(e.value)}} value={password} />
            </label><br />
            <button type="submit">로그인</button>
          </form>
        </div>
      </section>
    </main>
  )
}

export default Login