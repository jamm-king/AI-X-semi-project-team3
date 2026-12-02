import React, { useContext, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import './Login.css';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../api/axios';

const Signup = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const { data } = await axios.post(
        url=API_BASE_URL + "/signup",
        data={
          email,
          password
        },
        config={
          withCredentials: true
        }
      );
      alert("회원가입 성공\n로그인 후 대시보드로 이동합니다");
    } catch(error) {
      alert("회원가입 실패");
    }
    try {
      await login(data.email, data.password);
      navigate("/dashboard", { replace: true })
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
          <h2>회원가입</h2>
          <p>이메일 중복확인과 비밀번호 조건 확인 후 가입합니다</p>
          <div className="login-tab-section">
            <Link className="login-tab-deactive" to="/login">로그인</Link>
            <Link className="login-tab-active" to="/signup">회원가입</Link>
          </div>
          <form onSubmit={handleSubmit}>
            <label>이메일<br />
              <input type="text" placeholder="newuser@company.com" onChange={(e)=>{setEmail(e.value)}} value={email} />
            </label><br />
            <label>비밀번호<br />
              <input type="text" placeholder="8자 이상, 숫자와 특수문자 포함" onChange={(e)=>{setPassword(e.value)}} value={password} />
            </label><br />
            <button type="submit">가입하기</button>
          </form>
        </div>
      </section>
    </main>
  )
}

export default Signup;