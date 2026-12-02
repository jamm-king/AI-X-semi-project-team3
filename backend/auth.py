import bcrypt
import jwt
from datetime import datetime, timedelta, timezone
from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy.orm import Session
from config import settings

######## DB파일 경로확인 #######
from database import get_session
from repositories import UserRepository

SECRET_KEY = settings.SECRET_KEY
ALGORITHM = settings.ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES = settings.ACCESS_TOKEN_EXPIRE_MINUTES
REFRESH_TOKEN_EXPIRE_DAYS = settings.REFRESH_TOKEN_EXPIRE_DAYS

security = HTTPBearer()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic 스키마
class BaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# 회원가입 / 로그인 입력 모델
class UserCreate(BaseModel):
    email: EmailStr = Field(max_length=100, description="이메일 형식")
    password: str = Field(
        min_length=4,
        max_length=50,
        description="4~50자",
    )


# 회원가입, 로그인 시 반환
class UserResponse(BaseResponse):
    id: int
    email: EmailStr


# 로그인, 토큰 재발급 응답 모델
class TokenResponse(BaseModel):
    userId: int
    accessToken: str

# 의존성 주입(DB세션을 새로 열어 UserRepository를 생성)
def get_user_repo(db: Session = Depends(get_session)) -> UserRepository:
    return UserRepository(session=db)


# 해시된 비밀번호를 생성하는 함수(DB 내부에서 처리했다면 불필요)
# def hash_password(password: str) -> str:
#     password_bytes = password.encode("utf-8")
#     hashed = bcrypt.hashpw(password_bytes, bcrypt.gensalt())
#     return hashed.decode("utf-8")


# 비밀번호 검증(현재비번, 해시된 비번 같은지) True/False 반환
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(
        plain_password.encode("utf-8"),
        hashed_password.encode("utf-8"),
    )


# JWT 토큰 생성
def create_token(data: dict, expires_delta: timedelta) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# JWT 토큰 검증 함수 
# 원본 딕셔너리 반환({"sub": str(user.id), "type": "토큰종류", "exp": 토큰만료시각})
def verify_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=401, detail="토큰이 만료되었습니다. 다시 로그인해 주세요."
        )
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="유효하지 않은 토큰입니다.")


# 로그인 되었는지 안되었는지 검사
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    user_repo: UserRepository = Depends(get_user_repo),
):
    # 순수토큰만 꺼내서 원래 들어 있던 데이터 저장
    payload = verify_token(credentials.credentials)

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="유효하지 않은 토큰 타입입니다.(액세스 토큰이 필요합니다.)",
        )

    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="유효하지 않은 토큰입니다.(사용자 정보가 없습니다.)",
        )

    user = user_repo.get(int(user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="사용자를 찾을 수 없습니다.",
        )
    return user


# 회원가입
@app.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def signup(
    user_data: UserCreate,
    user_repo: UserRepository = Depends(get_user_repo),
):
    existing_user = user_repo.find_by_email(user_data.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이미 등록된 이메일입니다.",
        )
    ### DB 암호화(내부에서 비밀번호를 암호화(해싱)해서 저장) 확인 ####    
    # 라우터에서 비밀번호 복제본을 만들면서 update에 적힌 항목만 덮어씀
    # bcrypt로 해싱한 복사본 생성
    # hashed_user_data = user_data.model_copy(
    #     update={"password": hash_password(user_data.password)}
    # )
    # new_user = user_repo.create(data=hashed_user_data)
    
    new_user = user_repo.create(data=user_data)
    return new_user


# 로그인
@app.post("/login", response_model=TokenResponse)
def login(
    login_data: UserCreate,
    response: Response,
    user_repo: UserRepository = Depends(get_user_repo),
):
    # user(email)가 존재하는지 확인하고, 비밀번호가 일치하는지 확인
    user = user_repo.find_by_email(login_data.email)
    if not user or not verify_password(login_data.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="이메일 또는 비밀번호가 잘못되었습니다.",
        )
    # New 엑세스 토큰 생성
    access_token = create_token(
        {"sub": str(user.id), "type": "access"},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    # New 리프레시 토큰 생성
    refresh_token = create_token(
        {"sub": str(user.id), "type": "refresh"},
        timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    )

    # HttpOnly 쿠키에 refreshToken 저장
    response.set_cookie(
        key="refreshToken", # 브라우저 쿠키 저장소에 저장될 이름표
        value=refresh_token, # 브라우저 쿠키 저장소에 저장될 값
        httponly=True, # 자바스크립트 코드로 쿠키를 훔쳐보지 못하게 막음(해킹XSS 공격 방지)
        secure=False,  # F : 암호화 되지 않은 http://통신에서도 브라우저가 쿠키 저장(HTTPS 배포 시 True로 변경)
        samesite="lax", # 브라우저가 다른 도메인에서 쿠키를 보내는 것을 제한(보안 강화)
        #프론트엔드 요청시 credentials: "include"나 withCredentials: true 옵션 주기(포트번호 달라도 같은 사이트면 쿠키 전송)
        max_age=60 * 60 * 24 * REFRESH_TOKEN_EXPIRE_DAYS, #쿠키의 유효기간(초 단위)
        path="/", # 최상단 루트 : 쿠키전송 허용범위(전체)
    )

    return TokenResponse(
        userId=user.id,
        accessToken=access_token,
    )

# accessToken이 만료로 토큰 재발급
@app.post("/refresh", response_model=TokenResponse)
def refresh_tokens(request: Request, response: Response):
    
    refresh_token = request.cookies.get("refreshToken")
    
    # 쿠키에서 꺼내온 리프레시 토큰이 존재하지 않으면 401 에러
    if refresh_token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="리프레시 토큰이 존재하지 않습니다.",
        )
        
    # 토큰검증(리플레시토큰 만료된 경우 401토근이 만료되었습니다. 종료)
    payload = verify_token(refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=401, 
            detail="유효하지 않은 토큰 타입입니다. (리프레시 토큰이 필요합니다.)"
        )

    #리플레시 토큰 유효하다면 엑세스, 리플레시 토큰 둘다 재발급
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=401, 
            detail="유효하지 않은 토큰입니다."
        )

    access_token = create_token(
        {"sub": user_id, "type": "access"},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh_token = create_token(
        {"sub": user_id, "type": "refresh"},
        timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    )

    # 새로 발급한 refreshToken으로 쿠키 갱신
    response.set_cookie(
        key="refreshToken",
        value=refresh_token,
        httponly=True,
        secure=False,  # HTTPS 배포 시 True로 변경
        samesite="lax",
        max_age=60 * 60 * 24 * REFRESH_TOKEN_EXPIRE_DAYS,
        path="/",
    )
    
    return TokenResponse(
            userId=int(user_id),
            accessToken=access_token,
    )

# 로그아웃
@app.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key="refreshToken",
        path="/",
        httponly=True,
        secure=False,
        samesite="lax",
    )
    return {"message": "로그아웃 되었습니다."}