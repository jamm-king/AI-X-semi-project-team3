import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './Manage.css'; // 공통 관리 페이지 스타일 파일 불러오기

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''; // API 기본 주소 설정
const USE_MOCK_FALLBACK = true; // 백엔드 미개발 시 500/연결 오류 발생 시 로컬 목업 데이터로 대체

// 초기 상품 목업 데이터 (ERD 및 ProductResponse 기준)
const MOCK_PRODUCTS = [
  { id: 1, code: 'PRD-001', name: '히알루론산 수분 세럼', category: '스킨케어', qty: 500 },
  { id: 2, code: 'PRD-002', name: '시카 진정 수분크림', category: '스킨케어', qty: 320 },
  { id: 3, code: 'PRD-003', name: '약산성 폼클렌저', category: '클렌징', qty: 640 },
  { id: 4, code: 'PRD-004', name: '톤업 선크림', category: '선케어', qty: 210 },
];

// 초기 매입처 목업 데이터 (ERD 및 SellerResponse 기준)
const MOCK_SELLERS = [
  { id: 1, name: '뷰티원 코스메틱', manager: '김담당', email: 'beauty1@example.com', phone: '010-1234-5678' },
];

// 초기 입고 내역 목업 데이터 (S05 화면 기획 및 InboundResponse 기준)
const INITIAL_MOCK_INBOUNDS = [
  {
    id: 104,
    date: '2026-11-24T00:00:00',
    product: MOCK_PRODUCTS[0],
    seller: MOCK_SELLERS[0],
    qty: 200,
  },
  {
    id: 103,
    date: '2026-11-21T00:00:00',
    product: MOCK_PRODUCTS[2],
    seller: MOCK_SELLERS[0],
    qty: 300,
  },
  {
    id: 102,
    date: '2026-11-18T00:00:00',
    product: MOCK_PRODUCTS[1],
    seller: MOCK_SELLERS[0],
    qty: 150,
  },
  {
    id: 101,
    date: '2026-11-15T00:00:00',
    product: MOCK_PRODUCTS[3],
    seller: MOCK_SELLERS[0],
    qty: 100,
  },
];

// 오늘 날짜를 YYYY-MM-DD 형식으로 반환
const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// 응답 데이터(date)를 input[type="date"]용 YYYY-MM-DD로 변환
const formatDateForInput = (dateValue) => {
  if (!dateValue) return getTodayDateString();
  const str = String(dateValue);
  if (str.includes('T')) return str.split('T')[0];
  if (str.includes(' ')) return str.split(' ')[0];
  return str.slice(0, 10);
};

// 최신 입고 내역이 상단에 오도록 정렬
const sortInboundsDesc = (list) =>
  [...list].sort((a, b) => {
    const timeA = new Date(a.date || 0).getTime();
    const timeB = new Date(b.date || 0).getTime();
    if (timeB !== timeA) return timeB - timeA;
    return (b.id || 0) - (a.id || 0);
  });

// API 호출 공통 헬퍼 (Bearer 토큰 인증 포함)
const requestInboundApi = async (path, options = {}) => {
  const token = localStorage.getItem('accessToken') || '';
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const err = new Error(`요청 실패 (HTTP ${response.status})`);
    err.status = response.status;
    throw err;
  }

  const json = await response.json();
  if (typeof json.code === 'number' && json.code !== 200 && json.code !== 0) {
    throw new Error(json.message || `처리 중 오류가 발생했습니다. (code: ${json.code})`);
  }
  return json;
};

const InboundManage = () => {
  // 입고 목록 및 페이지네이션 상태
  const [inbounds, setInbounds] = useState([]);
  const [page, setPage] = useState(0);
  const [size] = useState(20);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isMockMode, setIsMockMode] = useState(false);

  // 상품 및 매입처 옵션 목록 상태
  const [products, setProducts] = useState(MOCK_PRODUCTS);
  const [sellers, setSellers] = useState(MOCK_SELLERS);

  // 입력줄(등록/수정 폼) 상태
  const [editingId, setEditingId] = useState(null); // null이면 신규 등록, 값이 있으면 수정 모드
  const [date, setDate] = useState(getTodayDateString());
  const [productId, setProductId] = useState(String(MOCK_PRODUCTS[0].id));
  const [qty, setQty] = useState('');
  const [sellerId, setSellerId] = useState(String(MOCK_SELLERS[0].id));

  // 입고 내역 조회 (GET /inbound?page={page}&size={size})
  const fetchInbounds = useCallback(async (targetPage = page) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await requestInboundApi(`/inbound?page=${targetPage}&size=${size}`, {
        method: 'GET',
      });
      const list = Array.isArray(res.data) ? res.data : [];
      setInbounds(sortInboundsDesc(list));
      setIsMockMode(false);
    } catch {
      if (USE_MOCK_FALLBACK) {
        // 백엔드 미개발 상태에서는 목업 데이터로 화면 동작 유지
        setInbounds((prev) =>
          prev.length > 0 ? sortInboundsDesc(prev) : sortInboundsDesc(INITIAL_MOCK_INBOUNDS)
        );
        setIsMockMode(true);
      } else {
        setErrorMsg('입고 내역을 불러오지 못했습니다.');
      }
    } finally {
      setLoading(false);
    }
  }, [page, size]);

  // 상품 목록 조회 (드롭다운 구성용)
  const fetchProducts = useCallback(async () => {
    try {
      const res = await requestInboundApi('/product?page=0&size=100', { method: 'GET' });
      const list = Array.isArray(res.data) ? res.data : [];
      if (list.length > 0) {
        setProducts(list);
        setProductId((prev) => prev || String(list[0].id));
      }
    } catch {
      // 백엔드 미개발 시 기본 목업 상품 목록 유지
      setProducts(MOCK_PRODUCTS);
    }
  }, []);

  // 매입처 목록 조회 (선택형 매입처 드롭다운용)
  const fetchSellers = useCallback(async () => {
    try {
      const res = await requestInboundApi('/seller?page=0&size=100', { method: 'GET' });
      const list = Array.isArray(res.data) ? res.data : [];
      if (list.length > 0) {
        setSellers(list);
        setSellerId((prev) => prev || String(list[0].id));
      }
    } catch {
      // 백엔드 미개발 시 기본 목업 매입처 목록 유지
      setSellers(MOCK_SELLERS);
    }
  }, []);

  useEffect(() => {
    fetchInbounds(page);
  }, [fetchInbounds, page]);

  useEffect(() => {
    fetchProducts();
    fetchSellers();
  }, [fetchProducts, fetchSellers]);

  // 상품 선택 옵션 통합
  const productOptions = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      if (p && p.id != null) map.set(Number(p.id), p);
    });
    inbounds.forEach((item) => {
      if (item?.product && item.product.id != null && !map.has(Number(item.product.id))) {
        map.set(Number(item.product.id), item.product);
      }
    });
    return Array.from(map.values());
  }, [products, inbounds]);

  // 매입처 선택 옵션 통합
  const sellerOptions = useMemo(() => {
    const map = new Map();
    sellers.forEach((s) => {
      if (s && s.id != null) map.set(Number(s.id), s);
    });
    inbounds.forEach((item) => {
      if (item?.seller && item.seller.id != null && !map.has(Number(item.seller.id))) {
        map.set(Number(item.seller.id), item.seller);
      }
    });
    return Array.from(map.values());
  }, [sellers, inbounds]);

  // 입력줄 초기화
  const resetForm = () => {
    setEditingId(null);
    setDate(getTodayDateString());
    setQty('');
    if (productOptions.length > 0) {
      setProductId(String(productOptions[0].id));
    }
    if (sellerOptions.length > 0) {
      setSellerId(String(sellerOptions[0].id));
    }
  };

  // 등록(POST /inbound) 또는 수정 저장(PUT /inbound)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedQty = Number(qty);
    const parsedProductId = Number(productId);
    const parsedSellerId = sellerId ? Number(sellerId) : (sellerOptions[0]?.id ?? 1);

    if (!date) {
      setErrorMsg('입고일을 선택해 주세요.');
      return;
    }
    if (!parsedProductId) {
      setErrorMsg('상품을 선택해 주세요.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setErrorMsg('입고 수량은 1 이상의 숫자로 입력해 주세요.');
      return;
    }

    // InboundCreate 스키마에 맞춘 요청 바디 구성
    const inboundCreatePayload = {
      ...(editingId != null ? { id: editingId } : {}),
      date: `${date}T00:00:00`,
      productId: parsedProductId,
      qty: parsedQty,
      sellerId: parsedSellerId,
    };

    const matchedProduct =
      productOptions.find((p) => Number(p.id) === parsedProductId) || MOCK_PRODUCTS[0];
    const matchedSeller =
      sellerOptions.find((s) => Number(s.id) === parsedSellerId) || MOCK_SELLERS[0];

    setSubmitting(true);
    try {
      if (editingId != null) {
        // 기존 입고 내역 수정 (PUT /inbound)
        await requestInboundApi('/inbound', {
          method: 'PUT',
          body: JSON.stringify({ data: inboundCreatePayload }),
        });
      } else {
        // 신규 입고 내역 등록 (POST /inbound)
        await requestInboundApi('/inbound', {
          method: 'POST',
          body: JSON.stringify({ data: inboundCreatePayload }),
        });
      }
      resetForm();
      await fetchInbounds(page);
    } catch {
      if (USE_MOCK_FALLBACK) {
        // 백엔드 미개발 시 프론트 상태 기준으로 등록/수정 시뮬레이션
        setInbounds((prev) => {
          if (editingId != null) {
            const updated = prev.map((row) =>
              row.id === editingId
                ? {
                    ...row,
                    date: `${date}T00:00:00`,
                    product: matchedProduct,
                    seller: matchedSeller,
                    qty: parsedQty,
                  }
                : row
            );
            return sortInboundsDesc(updated);
          }
          const nextId = prev.reduce((max, row) => Math.max(max, Number(row.id) || 0), 100) + 1;
          const created = {
            id: nextId,
            date: `${date}T00:00:00`,
            product: matchedProduct,
            seller: matchedSeller,
            qty: parsedQty,
          };
          return sortInboundsDesc([created, ...prev]);
        });
        setIsMockMode(true);
        resetForm();
      } else {
        setErrorMsg('입고 저장 중 오류가 발생했습니다.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // 수정 버튼 클릭 시 입력줄에 해당 내역 값 채우기
  const handleEditClick = (item) => {
    setErrorMsg('');
    setEditingId(item.id);
    setDate(formatDateForInput(item.date));
    setProductId(item.product?.id != null ? String(item.product.id) : '');
    setQty(item.qty != null ? String(item.qty) : '');
    setSellerId(item.seller?.id != null ? String(item.seller.id) : '');
  };

  // 삭제 버튼 클릭 시 입고 내역 삭제 (DELETE /inbound/{inboundId})
  const handleDeleteClick = async (inboundId) => {
    if (!inboundId) return;
    setErrorMsg('');
    try {
      await requestInboundApi(`/inbound/${inboundId}`, {
        method: 'DELETE',
      });
      if (editingId === inboundId) {
        resetForm();
      }
      await fetchInbounds(page);
    } catch {
      if (USE_MOCK_FALLBACK) {
        // 백엔드 미개발 시 프론트 목록에서 삭제 시뮬레이션
        setInbounds((prev) => prev.filter((row) => row.id !== inboundId));
        if (editingId === inboundId) {
          resetForm();
        }
        setIsMockMode(true);
      } else {
        setErrorMsg('입고 내역 삭제 중 오류가 발생했습니다.');
      }
    }
  };

  return (
    <section className="manage-page">
      {/* 페이지 헤더 */}
      <div className="manage-header">
        <h2 className="manage-title">입고 관리</h2>
        <p className="manage-desc">입고 내역을 등록·수정·삭제한다</p>
      </div>

      {/* 백엔드 미연결 안내 (목업 동작 중일 때만 표시) */}
      {isMockMode && (
        <div className="manage-alert">
          백엔드 API 미연결 상태로 임시 샘플 데이터로 동작 중입니다. (POST/PUT/DELETE/GET 연동 대기)
        </div>
      )}

      {/* 오류 알림 메시지 */}
      {errorMsg && <div className="manage-alert">{errorMsg}</div>}

      {/* 1, 2번: 입고 입력줄 및 등록/수정 버튼 영역 */}
      <form className="manage-form-card" onSubmit={handleSubmit}>
        <div className="manage-form-grid">
          <div className="manage-field">
            <label htmlFor="inbound-date" className="manage-label">입고일</label>
            <input
              id="inbound-date"
              type="date"
              className="manage-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="manage-field manage-field--wide">
            <label htmlFor="inbound-product" className="manage-label">상품</label>
            <select
              id="inbound-product"
              className="manage-select"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              required
            >
              <option value="">상품을 선택하세요</option>
              {productOptions.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.code ? `${prod.code} ${prod.name}` : prod.name}
                </option>
              ))}
            </select>
          </div>

          {sellerOptions.length > 0 && (
            <div className="manage-field">
              <label htmlFor="inbound-seller" className="manage-label">매입처</label>
              <select
                id="inbound-seller"
                className="manage-select"
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
              >
                {sellerOptions.map((seller) => (
                  <option key={seller.id} value={seller.id}>
                    {seller.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="manage-field manage-field--narrow">
            <label htmlFor="inbound-qty" className="manage-label">수량 (개)</label>
            <input
              id="inbound-qty"
              type="number"
              min="1"
              step="1"
              placeholder="200"
              className="manage-input"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              required
            />
          </div>

          <div className="manage-actions">
            <button
              type="submit"
              className="manage-submit-btn"
              disabled={submitting}
            >
              {submitting ? '처리 중...' : editingId != null ? '수정 완료' : '등록'}
            </button>
            {editingId != null && (
              <button
                type="button"
                className="manage-cancel-btn"
                onClick={resetForm}
              >
                취소
              </button>
            )}
          </div>
        </div>
      </form>

      {/* 3, 4, 5번: 입고 내역 목록 테이블 영역 */}
      <div className="manage-list-card">
        <div className="manage-list-header">
          <div>
            <h3 className="manage-list-title">입고 내역</h3>
            <span className="manage-list-count">총 {inbounds.length}건</span>
          </div>

          <div className="manage-pagination">
            <button
              type="button"
              className="manage-page-btn"
              disabled={page === 0 || loading}
              onClick={() => setPage((prev) => Math.max(0, prev - 1))}
            >
              이전
            </button>
            <span className="manage-page-info">{page + 1} 페이지</span>
            <button
              type="button"
              className="manage-page-btn"
              disabled={inbounds.length < size || loading}
              onClick={() => setPage((prev) => prev + 1)}
            >
              다음
            </button>
          </div>
        </div>

        <div className="manage-table-wrap">
          <table className="manage-table">
            <thead>
              <tr>
                <th>입고일</th>
                <th>상품코드</th>
                <th>상품명</th>
                <th className="text-right">수량</th>
                <th className="text-center">관리</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="manage-empty">입고 내역을 불러오는 중입니다...</td>
                </tr>
              ) : inbounds.length === 0 ? (
                <tr>
                  <td colSpan="5" className="manage-empty">등록된 입고 내역이 없습니다.</td>
                </tr>
              ) : (
                inbounds.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDateForInput(item.date)}</td>
                    <td>{item.product?.code ?? '-'}</td>
                    <td>{item.product?.name ?? '-'}</td>
                    <td className="text-right manage-qty-cell">
                      {Number(item.qty ?? 0).toLocaleString()}개
                    </td>
                    <td className="text-center">
                      <div className="manage-row-actions">
                        <button
                          type="button"
                          className="manage-edit-btn"
                          onClick={() => handleEditClick(item)}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className="manage-delete-btn"
                          onClick={() => handleDeleteClick(item.id)}
                        >
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default InboundManage;