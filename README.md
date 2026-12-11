# AI 뷰티 기업 경영 의사결정 시스템

화장품 유통사의 입출고·주문 원장을 바탕으로 **이번 주에 어떤 상품을 얼마나 더 발주해야 하는지** 판단할 수 있는 재고 관리 서비스입니다.

![상품별 입출고와 재고 현황을 보여주는 대시보드](docs/images/대시보드1.png)

[주요 기능](#2-주요-기능) · [서비스 화면](#3-서비스-화면) · [시스템 아키텍처](#5-시스템-아키텍처) · [트러블슈팅](#9-트러블슈팅) · [로컬 실행 방법](#11-로컬-실행-방법)

## 1. 프로젝트 소개

**AI+X 융복합 인재 양성 과정 · 세미 프로젝트 3팀 · 2026년 12월**

현재고만 보면 이미 접수했지만 아직 출고하지 않은 주문과 앞으로 들어올 주문을 구분하기 어렵습니다. 이 서비스는 엑셀 원장을 상품·거래처별 이력으로 정리하고, 주간 수요를 예측해 발주 판단에 필요한 정보를 제공합니다.

1. **현황 파악** — 원장을 업로드하고 대시보드에서 입출고 추이와 현재고를 확인합니다.
2. **발주 후보 선정** — 남은 예측 수요를 기준으로 적정 재고와 추천 발주량을 계산합니다.
3. **입고 계획 비교** — 예상 입고일과 입고량을 바꿔 보며 미출고 주문까지 반영한 일요일 기말재고를 확인합니다.

## 2. 주요 기능

| 기능 | 할 수 있는 일 |
| --- | --- |
| 대시보드 | 상품·매입처·판매처·기간을 기준으로 입출고와 재고를 조회하고 상품별 예측 수요와 추천 발주량 확인 |
| 재고 시뮬레이션 | 과거 기말재고와 예상 재고를 한 그래프에서 비교하고 입고 계획에 따른 부족 수량 확인 |
| 상품·거래처 관리 | 상품 정보와 이미지, 매입처와 판매처 등록·조회·수정·삭제 |
| 입고·주문·출고 관리 | 매입처별 입고, 판매처별 복수 상품 주문, 판매 및 판매 외 출고 관리 |
| 통합 검색 | 상품·거래처·최근 입출고 내역을 검색하고 선택한 항목의 관리 화면으로 이동 |
| 엑셀 업로드 | 거래 원장과 상품 이미지 파일을 각각 또는 함께 등록하고 처리 건수와 행별 오류 확인 |
| 회원 인증 | 회원가입, 로그인, 토큰 갱신, 로그아웃 |

## 3. 서비스 화면

각 항목을 펼치면 실제 서비스 화면을 볼 수 있습니다.

<details>
<summary>대시보드와 재고 시뮬레이션</summary>

**대시보드 상세**

![대시보드 상세 화면](docs/images/대시보드2.png)

**재고 시뮬레이션**

![재고 시뮬레이션 화면](docs/images/재고시뮬레이션.png)

</details>

<details>
<summary>엑셀 업로드</summary>

**업로드**

![업로드 화면](docs/images/업로드.png)

</details>

<details>
<summary>상품과 거래처 관리</summary>

**상품 관리**

![상품 관리 화면](docs/images/상품관리.png)

**매입처 관리**

![매입처 관리 화면](docs/images/매입처관리.png)

**판매처 관리**

![판매처 관리 화면](docs/images/판매처관리.png)

</details>

<details>
<summary>입고·주문·출고 관리</summary>

**입고 관리**

![입고 관리 화면](docs/images/입고관리.png)

**주문 관리**

![주문 관리 화면](docs/images/주문관리.png)

**출고 관리**

![출고 관리 화면](docs/images/출고관리.png)

</details>

<details>
<summary>회원가입과 로그인</summary>

**회원가입**

![회원가입 화면](docs/images/회원가입.png)

**로그인**

![로그인 화면](docs/images/로그인.png)

</details>

## 4. 기술 스택

| 영역 | 기술 |
| --- | --- |
| 프론트엔드 | React 19, JavaScript, Vite, React Router, Axios, CSS, SVG |
| 백엔드 | Python, FastAPI, Uvicorn, SQLAlchemy, Pydantic, PyJWT, bcrypt |
| 데이터 처리 | MySQL, PyMySQL, openpyxl, Pillow |
| 수요 예측 | pandas, NumPy, scikit-learn, joblib |
| 배포 | Docker, Nginx, AWS ECR, ECS Fargate, ALB, RDS, S3 |
| 권한·설정·관측 | IAM, Systems Manager Parameter Store, CloudWatch Logs |

## 5. 시스템 아키텍처

시드니 리전(`ap-southeast-2`)의 두 가용 영역에 프론트엔드와 백엔드 태스크를 각각 하나씩 배치했습니다. 인터넷에 공개한 ALB가 HTTP 요청을 받아 프라이빗 서브넷의 태스크로 전달합니다.

```mermaid
flowchart TB
    client["브라우저"] -->|HTTP 80| alb["ALB · 퍼블릭 서브넷 2개"]
    alb -->|기본 규칙| front["프론트엔드 대상 그룹 · 80"]
    alb -->|"/api/*"| back["백엔드 대상 그룹 · 8000"]
    subgraph azA["ap-southeast-2a · 프라이빗 서브넷"]
        fa["Fargate · Nginx + React"]
        ba["Fargate · FastAPI"]
        db[("RDS MySQL · Single-AZ")]
    end
    subgraph azC["ap-southeast-2c · 프라이빗 서브넷"]
        fc["Fargate · Nginx + React"]
        bc["Fargate · FastAPI"]
    end
    front --> fa
    front --> fc
    back --> ba
    back --> bc
    ba --> db
    bc --> db
    ba --> s3["S3 · 상품 이미지"]
    bc --> s3
    client -. "서명된 URL로 이미지 조회" .-> s3
```

- **요청 경로** — Nginx가 React 정적 파일을 제공합니다. 브라우저가 같은 호스트의 `/api/*`로 보낸 요청은 ALB가 FastAPI로 직접 전달합니다.
- **배포 경로** — 프론트엔드와 백엔드 이미지를 ECR에 올리고 ECS 서비스가 태스크 정의에 지정된 이미지를 실행합니다. 두 서비스는 각각 태스크 2개를 유지합니다.
- **네트워크와 권한** — NAT 게이트웨이 없이 ECR API·Docker 레지스트리, CloudWatch Logs, SSM용 인터페이스 엔드포인트와 S3 게이트웨이 엔드포인트를 사용합니다. 태스크 실행 역할은 이미지 다운로드, 로그 전송, Parameter Store의 `DATABASE_URL`과 `SECRET_KEY` 주입에 사용합니다. 백엔드 태스크 역할은 애플리케이션의 S3 접근에 사용합니다.
- **가용성 범위** — 두 가용 영역의 백엔드가 하나의 RDS 인스턴스를 공유합니다. 애플리케이션은 이중화했지만 DB 장애 시에는 두 영역 모두 영향을 받습니다.

## 6. 데이터베이스 설계

<details>
<summary>ER 다이어그램 보기</summary>

![상품, 거래처, 입출고, 주문의 관계](docs/ER다이어그램.png)

</details>

| 관계 | 설계 의도 |
| --- | --- |
| 매입처 → 입고 → 상품 | 어느 매입처에서 어떤 상품이 몇 개 들어왔는지 기록합니다. |
| 판매처 → 주문 → 주문 상품 → 상품 | 한 주문에 여러 상품을 담고 품목별 주문량과 처리 상태를 관리합니다. |
| 주문 상품 → 판매 출고 | 주문을 통해 판매처를 조회합니다. 판매 외 출고는 연결된 주문이나 판매처가 없을 수 있습니다. |
| 상품 → 수요 예측 | 상품과 예측 대상 주를 기준으로 기존 예측 결과를 조회합니다. |

상품에는 현재고를 보관합니다. 과거 특정일의 기말재고는 현재고에서 **그날 이후의 입고량을 빼고 출고량을 더해** 복원합니다. 업로드한 원장에 기말재고가 있으면 상품별 마지막 기말재고를 반영합니다.

## 7. AI 수요 예측 모델

상품별로 월요일부터 일요일까지의 **판매 주문 수량**을 예측합니다. 주문이 접수된 시점과 실제 출고 시점이 다를 수 있어 주문량과 출고량을 구분합니다.

| 항목 | 내용 |
| --- | --- |
| 모델 | scikit-learn `HistGradientBoostingRegressor` |
| 입력 | 상품코드·카테고리·브랜드, 월·주차, 직전 4주 주문량, 이동평균·표준편차·증감량, 전주 기말재고·출고량 |
| 전처리 | 범주형 값 인코딩, 학습 시 저장한 IQR 경계로 주문량 이상치 제한 |
| 평가 | 학습 노트북의 테스트 결과에서 MAE가 8.97개에서 8.69개로 감소했고 최종 R²는 0.9912였습니다. |

[학습 노트북](ai/Semi_project%20%281%29.ipynb)에서 모델을 학습하고, 백엔드는 [모델·인코더·이상치 경계](backend/ai)를 읽어 [주간 예측](backend/app/services/demand.py)을 수행합니다. 직전 4주를 구성할 이력이 부족하면 예측 불가 사유를 반환합니다.

### 예측값을 발주량으로 바꾸는 방법

[대시보드 계산 로직](frontend/src/features/dashboard/utils/inventory.js)은 이번 주에 이미 접수한 주문을 차감하고 남은 수요에 기본 안전 재고율 20%를 적용합니다.

```text
남은 예측 수요 = max(0, 주간 예측 주문량 − 해당 주 접수 주문량)
적정 재고      = 남은 예측 수요 + 올림(남은 예측 수요 × 0.2)
추천 발주량    = max(0, 적정 재고 − 현재고)
```

예를 들어 주간 예측이 300개이고 100개가 이미 접수됐다면 남은 수요는 200개, 적정 재고는 240개입니다. 현재고가 250개라면 추천 발주량은 0개입니다. 다만 미출고 주문이 80개 남아 있고 추가 입고가 없다면 시뮬레이션의 기말재고는 `250 − 200 − 80 = −30`개입니다. **추천 발주량이 0개여도 미출고 주문 때문에 재고가 부족해질 수 있습니다.**

[재고 시뮬레이션](frontend/src/features/simulation/stockProjection.js)은 오늘이 일요일이면 다음 주, 그 외에는 오늘부터 이번 주 일요일까지를 표시합니다. 예측 구간의 곡선은 주간 수요와 입고 계획을 바탕으로 보간한 값이므로 일별 실측값과 구분해서 해석합니다.

## 8. 주요 기술적 의사결정

| 결정 | 이유와 구현 |
| --- | --- |
| 관리 화면의 공통 동작을 훅으로 분리 | [관리 화면](frontend/src/features/manage)에서 목록 조회와 행 편집은 `useManage`와 `useRowEdit`으로 공유하고, 각 페이지는 입력 필드와 API 매핑을 정의합니다. |
| 과거 재고를 입출고 이력으로 복원 | [시뮬레이션 API](backend/app/routers/simulation.py)에서 날짜별 순변동량을 역순으로 적용합니다. 별도 일별 재고 테이블 없이 조회 시작일을 바꿀 수 있습니다. |
| 같은 주의 예측 결과 재사용 | 대시보드에서는 저장된 상품별 예측을 먼저 조회하고 누락된 상품만 추론합니다. 이미 접수한 주문량은 조회 시점에 다시 반영합니다. |
| 상품 이미지 저장소 분리 | [이미지 처리 모듈](backend/app/images)이 로컬에서는 파일을 저장하고 FastAPI가 `/uploads`로 제공합니다. 배포 환경에서는 S3에 원본을 저장하고 DB에는 객체 키만 보관해 두 태스크가 같은 이미지를 사용합니다. |

## 9. 트러블슈팅

### 1) 대용량 엑셀 저장 시간 단축

**문제** — 원장 한 행에서 입고, 주문, 주문 상품, 출고 레코드가 만들어집니다. 대량 저장 시 ORM이 DB에서 생성된 기본 키를 받아 연관 객체에 연결하는 과정이 병목이 됐습니다.

**해결** — [테스트 중 수정 · 6dc64dc](https://github.com/jamm-king/AI-X-semi-project-team3/commit/6dc64dc82b0f22e3a245350335211f03a6792973)에서 네 테이블의 `MAX(id)`를 저장 시작 시 각각 한 번 조회하도록 변경했습니다. [FileProcessor](backend/app/uploads/processor.py)가 테이블별 카운터를 증가시키며 객체 생성 시점에 ID를 지정해 DB가 생성한 키를 개별적으로 받아오는 부담을 줄였습니다.

**결과와 한계** — 대량 업로드 시간이 단축됐습니다. 다만 두 요청이 같은 최댓값을 읽으면 같은 ID를 할당할 수 있습니다. 여러 태스크에서 동시에 저장하려면 DB에서 ID 범위를 원자적으로 예약하는 등의 보완이 필요합니다.

### 2) 로그인 직후 관리 화면에서 발생한 401

**문제** — 로그인 후 사이드바에서 상품 관리로 이동하면 첫 조회가 401로 실패했습니다. 일반 링크로 문서 전체를 다시 불러오면서 메모리의 액세스 토큰이 사라졌고, 인증 상태를 복원하기 전에 하위 화면이 조회를 시작할 수 있었습니다.

**해결** — [사이드바 이동을 React Router의 Link로 변경](https://github.com/jamm-king/AI-X-semi-project-team3/commit/d6f3cf2b6ae24561ed6e8939d16116d92fcffef4)하고 [Layout에서 인증 상태를 확인](https://github.com/jamm-king/AI-X-semi-project-team3/commit/4b0fd6844d4146012732bfc7587143c0cd30d2e2)한 뒤 하위 화면을 렌더링했습니다.

**결과** — 앱 내부 이동에서는 로그인 상태가 유지되고, 새로고침 시에는 인증 초기화가 끝난 뒤 관리 화면의 첫 요청이 실행됩니다.

### 3) 엑셀 처리 중 다른 요청이 지연되는 문제

**문제** — 비동기 업로드 라우터에서 동기 방식의 엑셀 파싱과 DB 저장을 직접 실행해 이벤트 루프가 오래 점유됐습니다. 사용자는 파일 전송이 끝난 뒤에도 서버가 처리 중인지 알기 어려웠습니다.

**해결** — [업로드 처리 변경 · 486e451](https://github.com/jamm-king/AI-X-semi-project-team3/commit/486e451fcbbdfebd173b7f2eff036161facbe331)에서 데이터와 이미지 처리 함수를 `run_in_threadpool`로 실행했습니다. 화면에는 파일 전송과 서버 처리 상태를 구분해 표시하고 처리 중 중복 제출을 막았습니다.

**결과와 한계** — 파일을 처리하는 동안 이벤트 루프가 다른 요청을 받을 수 있습니다. 업로드 요청 자체는 저장이 끝날 때까지 응답을 기다리므로 장시간 작업에는 여전히 타임아웃이 발생할 수 있습니다.

### 4) AWS 배포 후 상태 검사 실패와 업로드 504

배포 중 발생한 오류를 대상 그룹, 리스너, 태스크 종료 사유로 나눠 확인했습니다.

| 증상 | 확인한 내용과 조치 |
| --- | --- |
| 백엔드 대상이 `Unhealthy`이고 상태 검사 시간 초과 | Uvicorn은 8000번에서 실행되지만 등록된 대상은 80번이었습니다. 태스크 정의와 서비스의 컨테이너 포트를 8000으로 맞추고 ALB 보안 그룹에서 오는 8000번 트래픽을 허용했습니다. `/healthz` 검사에서 두 대상 모두 `Healthy`가 됐습니다. |
| 회원가입 API가 404 반환 | 리스너의 `/api/` 규칙이 하위 경로를 포함하지 않아 요청이 Nginx로 전달됐습니다. 경로를 `/api/*`로 변경한 뒤 회원가입에 성공했습니다. |
| 대용량 업로드 중 504 반환 | 최초 실패에서 ECS 태스크의 메모리 부족과 종료 코드 137을 확인해 메모리를 512 MiB에서 2 GiB로 늘렸습니다. 이후 메모리 부족 기록 없이도 504가 재발해 메모리 증설만으로는 해결되지 않았습니다. |

**후속 개선 과제** — 장시간 업로드는 작업 ID와 HTTP 202를 먼저 반환하고 별도 작업자가 처리하도록 분리할 수 있습니다. 프론트엔드가 작업 상태를 조회하면 연결이 끊겨도 저장 결과를 확인할 수 있습니다.

## 10. 프로젝트 디렉토리 구조

```text
.
├── ai/                         학습 노트북과 원장 데이터
├── backend/
│   ├── ai/                     추론용 모델, 인코더, IQR 경계
│   ├── app/
│   │   ├── images/             로컬·S3 이미지 저장
│   │   ├── ml/                 예측 입력 생성과 모델 실행
│   │   ├── models/             SQLAlchemy 엔티티
│   │   ├── repositories/       DB 조회와 저장
│   │   ├── routers/            FastAPI 엔드포인트
│   │   ├── services/           비즈니스 로직
│   │   ├── uploads/            엑셀 파싱·검증·저장
│   │   └── schemas.py          요청·응답 스키마
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/                Axios 클라이언트
│   │   ├── features/           인증, 대시보드, 관리, 시뮬레이션, 업로드
│   │   ├── layout/             인증 확인, 사이드바, 통합 검색
│   │   └── pages/              페이지 구성
│   └── Dockerfile
└── docs/                       설계 문서, 발표 자료, 머신러닝 해설, 화면 캡처
```

## 11. 로컬 실행 방법

Python 3.13, Node.js 22.12 이상, npm, MySQL을 준비합니다. 아래 PowerShell 명령은 각 터미널에서 저장소 루트를 기준으로 시작합니다. 로컬 실행에는 AWS 계정이 필요하지 않습니다.

### ① MySQL 데이터베이스 생성

MySQL에 접속해 아래 SQL을 실행합니다. 애플리케이션용 계정에 해당 데이터베이스의 테이블 생성 및 읽기·쓰기 권한이 필요합니다.

```sql
CREATE DATABASE IF NOT EXISTS beautyai CHARACTER SET utf8mb4;
```

### ② 백엔드 설치와 환경 변수 설정

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-db.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```

[환경 변수 예시](backend/.env.example)를 복사한 `backend/.env`에 MySQL 계정과 마지막 명령으로 생성한 비밀 키를 입력합니다. 비밀번호에 URL 예약 문자가 포함되면 해당 문자를 퍼센트 인코딩합니다.

```dotenv
DATABASE_URL=mysql+pymysql://USER:PASSWORD@localhost:3306/beautyai
SECRET_KEY=생성한_비밀_키
AI_DIR=./ai
IMAGE_STORAGE=local
IMAGE_LOCAL_DIR=./uploads
API_PREFIX=
COOKIE_SECURE=false
```

같은 터미널에서 테이블을 생성하고 서버를 시작합니다.

```powershell
.\.venv\Scripts\python.exe -c "from app.db import get_database; get_database().create_all()"
.\.venv\Scripts\python.exe -m uvicorn app.routers.main:app --reload --port 8000
```

[상태 검사](http://localhost:8000/healthz)에서 `{"status":"ok"}`가 반환되면 서버가 실행 중입니다. [Swagger UI](http://localhost:8000/docs)에서 API 목록을 확인할 수 있습니다.

### ③ 프론트엔드 실행

새 터미널에서 `frontend/.env`에 아래 값을 설정합니다. 로컬 백엔드는 `API_PREFIX`가 비어 있으므로 주소 뒤에 `/api`를 붙이지 않습니다.

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

```powershell
Set-Location frontend
npm ci
npm run dev
```

### ④ 샘플 데이터로 확인

1. [로컬 서비스](http://localhost:5173)에서 회원가입 후 로그인합니다.
2. 상단 **데이터 업로드**에서 [기본 원장 42,600행](ai/수요예측_데이터_v2.xlsx)을 데이터 파일로 선택합니다. 상품 이미지 파일은 선택 사항입니다.
3. 저장 결과와 행별 오류를 확인하고 대시보드의 조회 기간을 원장 날짜에 맞춥니다. 추가 데이터가 필요하면 [12월 1~13일 원장 520행](ai/수요예측_데이터_12월1-13일.xlsx)을 사용합니다.
4. 재고 시뮬레이션에서 상품을 선택하고 예상 입고량을 바꿔 기말재고를 비교합니다.

직접 만든 원장은 [ExcelReader](backend/app/uploads/reader.py)가 읽는 `일별_원장데이터` 시트의 4행에 다음 열 이름을 포함해야 합니다.

```text
일자, 판매처, 상품코드, 상품명, 카테고리, 브랜드, 입고수량, 상품판매주문수량, 출고수량, 창고_기말재고
```

## 12. 팀 구성 및 역할

| 이름 | 담당 |
| --- | --- |
| 이재민 | 프론트엔드 개발, 백엔드 API 보완, AI 모델 서버 연동, Docker·AWS 배포 |
| 박미영 | 프론트엔드 개발 |
| 김현경 | 백엔드 API 개발 |
| 조안나 | 데이터베이스 설계 및 엑셀 업로드 구현 |
| 도창국 | 데이터 분석 및 수요 예측 모델 개발 |

## 13. 프로젝트 문서

| 구분 | 자료 |
| --- | --- |
| 기획 | [프로젝트 기획서](docs/프로젝트기획서.md) · [요구사항 정의서](docs/요구사항정의서.md) · [WBS](docs/WBS.xlsx) |
| 화면 | [화면 설계서](docs/AI뷰티경영_화면설계서_v2.pptx) · [서비스 화면 캡처](docs/images) |
| 데이터 | [데이터 구조](docs/데이터구조.md) · [ER 다이어그램](docs/ER다이어그램.png) · [테이블 다이어그램](docs/테이블다이어그램.png) |
| 백엔드 | [API 명세](docs/API명세.xlsx) · [DB 클래스 다이어그램](docs/클래스다이어그램_db.png) · [DTO 클래스 다이어그램](docs/클래스다이어그램_dto.png) |
| 발표 | [발표 자료 v2](docs/3팀_발표자료_v2.pptx) · [발표 자료 v1](docs/팀3_발표자료_v1.pptx) |
| 머신러닝 | [모델 학습 과정](ai/Semi_project%20%281%29.ipynb) · [단계별 코드 해설](docs/머신러닝_코드_단계별_해설.md) |

설계 문서는 기획 당시의 내용을 포함합니다. 현재 API 경로와 요청·응답 형식은 실행 중인 서버의 Swagger UI에서 확인할 수 있습니다.
