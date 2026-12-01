from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from sqlalchemy.orm import Session

######## DB 파일 경로 확인 #######
from database import get_session
from repositories import UserRepository


SECRET_KEY = "zustand-fastapi-jwt-secret-key-2026"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 2
REFRESH_TOKEN_EXPIRE_DAYS = 7

security = HTTPBearer()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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


# 회원가입 / 내 정보 조회 응답 모델
class UserResponse(BaseResponse):
    id: int
    email: EmailStr


# 로그인 / 토큰 재발급 응답 모델
class TokenResponse(BaseModel):
    userId: int
    accessToken: str
    refreshToken: str


# 토큰 재발급 요청 모델
class RefreshRequest(BaseModel):
    refreshToken: str


# ==================== 3. 의존성 및 유틸리티 함수 ====================
def get_user_repo(db: Session = Depends(get_session)) -> UserRepository:
    return UserRepository(session=db)


# 비밀번호 검증 (DB에서 bcrypt로 암호화해 저장한 경우)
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


# JWT 토큰 검증
def verify_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="TOKEN_EXPIRED",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="INVALID_TOKEN",
        )

# 현재 로그인한 유저 가져오기 (보호된 라우터에서 재사용)
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    user_repo: UserRepository = Depends(get_user_repo),
):
    token = credentials.credentials
    payload = verify_token(token)

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="INVALID_TOKEN_TYPE",
        )

    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="INVALID_TOKEN",
        )

    user = user_repo.get(int(user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="USER_NOT_FOUND",
        )

    return user

#  회원가입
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

    # UserRepository.create() 내부에서 bcrypt로 비밀번호 해싱 후 저장해야 함
    new_user = user_repo.create(data=user_data)
    return new_user


# 로그인
@app.post("/login", response_model=TokenResponse)
def login(
    login_data: UserCreate,
    user_repo: UserRepository = Depends(get_user_repo),
):
    user = user_repo.find_by_email(login_data.email)
    if not user or not verify_password(login_data.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="이메일 또는 비밀번호가 잘못되었습니다.",
        )

    access_token = create_token(
        {"sub": str(user.id), "type": "access"},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh_token = create_token(
        {"sub": str(user.id), "type": "refresh"},
        timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    )

    return TokenResponse(
        userId=user.id,
        accessToken=access_token,
        refreshToken=refresh_token,
    )

# 내 정보 조회 (Access Token 검증 테스트용)
@app.get("/me", response_model=UserResponse)
def get_me(current_user=Depends(get_current_user)):
    return current_user

# Access Token 재발급
@app.post("/refresh", response_model=TokenResponse)
def refresh_tokens(
    request: RefreshRequest,
    user_repo: UserRepository = Depends(get_user_repo),
):
    payload = verify_token(request.refreshToken)

    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="INVALID_TOKEN_TYPE",
        )

    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="INVALID_TOKEN",
        )

    user = user_repo.get(int(user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="USER_NOT_FOUND",
        )

    new_access_token = create_token(
        {"sub": str(user.id), "type": "access"},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    new_refresh_token = create_token(
        {"sub": str(user.id), "type": "refresh"},
        timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    )

    return TokenResponse(
        userId=user.id,
        accessToken=new_access_token,
        refreshToken=new_refresh_token,
    )
