import React, { useCallback, useEffect, useContext, useState } from 'react';
import { api } from '../../../api/axios'; // axios 인스턴스 (요청 인터셉터가 Access Token 자동 첨부)
import { AuthContext } from '../../auth/AuthContext'; // 인증 컨텍스트 연동
import '../Manage.css'; // 공통 관리 페이지 스타일

const USE_MOCK = true; // 백엔드 미개발 시 목업 데이터 사용 여부
const PAGE_SIZE = 20;

const MOCK_PRODUCTS = [
  { id: 1, code: 'PRD-001', name: '히알루론산 수분 세럼' },
  { id: 2, code: 'PRD-002', name: '시카 진정 수분크림' },
  { id: 3, code: 'PRD-003', name: '약산성 폼클렌저' },
  { id: 4, code: 'PRD-004', name: '톤업 선크림' },
];

const MOCK_BUYERS = [
  { id: 1, name: '(주)하늘코스메틱' },
  { id: 2, name: '뷰티몰 온라인' },
  { id: 3, name: '서울 에스테틱' },
];

const MOCK_OUTBOUNDS = [
  { id: 206, date: '2026-11-24', type: 'SALE', product: MOCK_PRODUCTS[0], buyer: MOCK_BUYERS[0], qty: 320 },
  { id: 205, date: '2026-11-23', type: 'SALE', product: MOCK_PRODUCTS[1], buyer: MOCK_BUYERS[1], qty: 250 },
  { id: 204, date: '2026-11-22', type: 'OTHER', product: MOCK_PRODUCTS[2], buyer: null, qty: 40 },
  { id: 203, date: '2026-11-21', type: 'SALE', product: MOCK_PRODUCTS[2], buyer: MOCK_BUYERS[0], qty: 400 },
  { id: 202, date: '2026-11-19', type: 'SALE', product: MOCK_PRODUCTS[0], buyer: MOCK_BUYERS[2], qty: 180 },
  { id: 201, date: '2026-11-18', type: 'OTHER', product: MOCK_PRODUCTS[3], buyer: null, qty: 20 },
];

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0));

const OutboundManage = () => {
  const { accessToken } = useContext(AuthContext); // 인증 상태 확인용 컨텍스트

  const [outbounds, setOutbounds] = useState([]);
  const [products, setProducts] = useState(MOCK_PRODUCTS);
  const [buyers, setBuyers] = useState(MOCK_BUYERS);
  const [page, setPage] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  // 행 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  // 상단 신규 등록 폼 상태
  const [date, setDate] = useState(today());
  const [type, setType] = useState('SALE'); // SALE: 판매, OTHER: 판매 외 출고
  const [productId, setProductId] = useState(String(MOCK_PRODUCTS[0].id));
  const [buyerId, setBuyerId] = useState(String(MOCK_BUYERS[0].id));
  const [qty, setQty] = useState('');

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id)) || MOCK_PRODUCTS[0];
  const findBuyer = (id) => (id ? buyers.find((b) => Number(b.id) === Number(id)) || null : null);
  const resetEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  // 출고·상품·고객 목록 조회 (GET /outbound)
  const loadData = useCallback(async () => {
    setErrorMsg('');
    if (USE_MOCK) {
      setProducts(MOCK_PRODUCTS);
      setBuyers(MOCK_BUYERS);
      setOutbounds((prev) => (prev.length ? prev : sortDesc(MOCK_OUTBOUNDS)));
      return;
    }

    try {
      const [outRes, prodRes, buyerRes] = await Promise.all([
        api.get('/outbound', { params: { page, size: PAGE_SIZE } }),
        api.get('/product', { params: { page: 1, size: 100 } }),
        api.get('/buyer', { params: { page: 1, size: 100 } }),
      ]);
      const outList = outRes.data?.data ?? outRes.data;
      const prodList = prodRes.data?.data ?? prodRes.data;
      const buyerList = buyerRes.data?.data ?? buyerRes.data;
      if (!Array.isArray(outList) || !Array.isArray(prodList) || !Array.isArray(buyerList)) {
        throw new Error('배열 형식 응답 아님');
      }
      setOutbounds(sortDesc(outList));
      setProducts(prodList);
      setBuyers(buyerList);
    } catch {
      setErrorMsg('출고 데이터를 불러오지 못했습니다.');
    }
  }, [page, accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 구분 변경 시 판매 외 출고(OTHER)일 때 고객 선택 비활성화 및 초기화
  const handleTypeChange = (nextType) => {
    setType(nextType);
    if (nextType === 'OTHER') {
      setBuyerId('');
    } else if (!buyerId && buyers[0]) {
      setBuyerId(String(buyers[0].id));
    }
  };

  // 상단 폼: 출고 내역 등록 (POST /outbound)
  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const numQty = Number(qty);
    if (!date || !type || !productId || !Number.isFinite(numQty) || numQty <= 0) {
      return setErrorMsg('출고일, 구분, 상품, 수량을 올바르게 입력하세요.');
    }
    if (type === 'SALE' && !buyerId) {
      return setErrorMsg('판매 출고 시 고객을 선택하세요.');
    }

    const prodId = Number(productId);
    const resolvedBuyerId = type === 'SALE' ? Number(buyerId) : null;
    const payload = {
      outbound_date: `${date}T00:00:00`,
      type,
      product_id: prodId,
      buyer_id: resolvedBuyerId,
      outbound_qty: numQty,
    };

    if (USE_MOCK) {
      const created = {
        id: Date.now(),
        date,
        type,
        product: findProduct(prodId),
        buyer: findBuyer(resolvedBuyerId),
        qty: numQty,
      };
      setOutbounds((prev) => sortDesc([created, ...prev]));
      setQty('');
      return;
    }

    try {
      await api.post('/outbound', { data: payload });
      setQty('');
      await loadData();
    } catch {
      setErrorMsg('출고 등록에 실패했습니다.');
    }
  };

  // 행 '수정' 클릭 시 해당 행을 편집 모드로 전환
  const startEdit = (row) => {
    setErrorMsg('');
    const rowType = row.type || 'SALE';
    setEditingId(row.id);
    setDraft({
      date: toDateInput(row.date || row.outbound_date),
      type: rowType,
      productId: String(row.product_id ?? row.product?.id ?? ''),
      buyerId: rowType === 'SALE' ? String(row.buyer_id ?? row.buyer?.id ?? buyers[0]?.id ?? '') : '',
      qty: String(row.qty ?? row.outbound_qty ?? ''),
    });
  };

  // 행 편집 중 구분 변경 처리
  const handleDraftTypeChange = (nextType) => {
    setDraft((prev) => ({
      ...prev,
      type: nextType,
      buyerId: nextType === 'SALE' ? prev.buyerId || String(buyers[0]?.id ?? '') : '',
    }));
  };

  // 행 '저장' 클릭 시 수정 반영 (PUT /outbound)
  const saveEdit = async (row) => {
    if (!draft) return;
    setErrorMsg('');

    const numQty = Number(draft.qty);
    const prodId = Number(draft.productId);
    if (!draft.date || !draft.type || !prodId || !Number.isFinite(numQty) || numQty <= 0) {
      return setErrorMsg('수정할 값을 확인하세요.');
    }
    if (draft.type === 'SALE' && !draft.buyerId) {
      return setErrorMsg('판매 출고 시 고객을 선택하세요.');
    }

    const resolvedBuyerId = draft.type === 'SALE' ? Number(draft.buyerId) : null;
    const payload = {
      id: row.id,
      outbound_date: `${draft.date}T00:00:00`,
      type: draft.type,
      product_id: prodId,
      buyer_id: resolvedBuyerId,
      outbound_qty: numQty,
    };

    if (USE_MOCK) {
      setOutbounds((prev) =>
        sortDesc(
          prev.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  date: payload.outbound_date,
                  type: draft.type,
                  product: findProduct(prodId),
                  buyer: findBuyer(resolvedBuyerId),
                  qty: numQty,
                }
              : item
          )
        )
      );
      resetEdit();
      return;
    }

    try {
      await api.put('/outbound', { data: payload });
      resetEdit();
      await loadData();
    } catch {
      setErrorMsg('출고 수정에 실패했습니다.');
    }
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /outbound/{outboundId})
  const handleDelete = async (id) => {
    setErrorMsg('');
    if (USE_MOCK) {
      setOutbounds((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) resetEdit();
      return;
    }

    try {
      await api.delete(`/outbound/${id}`);
      if (editingId === id) resetEdit();
      await loadData();
    } catch {
      setErrorMsg('출고 삭제에 실패했습니다.');
    }
  };

  const renderTypeBadge = (rowType) =>
    rowType === 'OTHER' ? (
      <span className="manage-badge manage-badge--warn">판매 외 출고</span>
    ) : (
      <span className="manage-badge manage-badge--ok">판매</span>
    );

  return (
    <section className="manage-page">
      {/* 페이지 헤더 */}
      <div className="manage-header">
        <h2 className="manage-title">출고 관리</h2>
        <p className="manage-desc">판매와 판매 외 출고 내역을 등록·수정·삭제한다</p>
      </div>

      {errorMsg && <div className="manage-alert">{errorMsg}</div>}

      {/* 1~4번: 상단 출고 등록 입력줄 */}
      <form className="manage-form-card" onSubmit={handleCreate}>
        <div className="manage-form-grid">
          <div className="manage-field">
            <label className="manage-label">출고일</label>
            <input type="date" className="manage-input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <div className="manage-field">
            <label className="manage-label">구분</label>
            <select className="manage-select" value={type} onChange={(e) => handleTypeChange(e.target.value)}>
              <option value="SALE">판매</option>
              <option value="OTHER">판매 외 출고</option>
            </select>
          </div>

          <div className="manage-field manage-field--wide">
            <label className="manage-label">상품</label>
            <select className="manage-select" value={productId} onChange={(e) => setProductId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code ? `${p.code} ${p.name}` : p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="manage-field">
            <label className="manage-label">고객 (판매일 때)</label>
            <select
              className="manage-select"
              value={buyerId}
              disabled={type !== 'SALE'}
              onChange={(e) => setBuyerId(e.target.value)}
            >
              {type !== 'SALE' ? (
                <option value="">해당 없음</option>
              ) : (
                buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="manage-field manage-field--narrow">
            <label className="manage-label">수량 (개)</label>
            <input
              type="number"
              min="1"
              className="manage-input"
              placeholder="120"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </div>

          <div className="manage-actions">
            <button type="submit" className="manage-submit-btn">등록</button>
          </div>
        </div>
      </form>

      {/* 5번: 출고 내역 테이블 (기본 읽기 전용, '수정' 클릭 시 해당 행 편집) */}
      <div className="manage-list-card">
        <div className="manage-list-header">
          <div>
            <h3 className="manage-list-title">출고 내역</h3>
            <span className="manage-list-count">총 {outbounds.length}건</span>
          </div>
          <div className="manage-pagination">
            <button
              type="button"
              className="manage-page-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              이전
            </button>
            <span className="manage-page-info">{page} 페이지</span>
            <button
              type="button"
              className="manage-page-btn"
              disabled={outbounds.length < PAGE_SIZE}
              onClick={() => setPage((p) => p + 1)}
            >
              다음
            </button>
          </div>
        </div>

        <div className="manage-table-wrap">
          <table className="manage-table">
            <thead>
              <tr>
                <th>출고일</th>
                <th>구분</th>
                <th>상품명</th>
                <th>고객</th>
                <th className="text-right">수량</th>
                <th className="text-center">관리</th>
              </tr>
            </thead>
            <tbody>
              {outbounds.length === 0 ? (
                <tr>
                  <td colSpan="6" className="manage-empty">
                    출고 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                outbounds.map((row) => {
                  const isEditing = editingId === row.id && draft;
                  const activeType = isEditing ? draft.type : row.type || 'SALE';
                  const prodInfo = findProduct(isEditing ? draft.productId : row.product_id ?? row.product?.id) || row.product;
                  const buyerInfo =
                    activeType === 'SALE'
                      ? findBuyer(isEditing ? draft.buyerId : row.buyer_id ?? row.buyer?.id) || row.buyer
                      : null;
                  const displayQty = row.qty ?? row.outbound_qty ?? 0;

                  return (
                    <tr key={row.id}>
                      <td>
                        {isEditing ? (
                          <input
                            type="date"
                            className="manage-cell-input"
                            value={draft.date}
                            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                          />
                        ) : (
                          toDateInput(row.date || row.outbound_date)
                        )}
                      </td>

                      <td>
                        {isEditing ? (
                          <select
                            className="manage-cell-select"
                            value={draft.type}
                            onChange={(e) => handleDraftTypeChange(e.target.value)}
                          >
                            <option value="SALE">판매</option>
                            <option value="OTHER">판매 외 출고</option>
                          </select>
                        ) : (
                          renderTypeBadge(activeType)
                        )}
                      </td>

                      <td>
                        {isEditing ? (
                          <select
                            className="manage-cell-select"
                            value={draft.productId}
                            onChange={(e) => setDraft({ ...draft, productId: e.target.value })}
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code ? `${p.code} ${p.name}` : p.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          prodInfo?.name ?? '-'
                        )}
                      </td>

                      <td>
                        {isEditing ? (
                          <select
                            className="manage-cell-select"
                            value={draft.buyerId}
                            disabled={draft.type !== 'SALE'}
                            onChange={(e) => setDraft({ ...draft, buyerId: e.target.value })}
                          >
                            {draft.type !== 'SALE' ? (
                              <option value="">—</option>
                            ) : (
                              buyers.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))
                            )}
                          </select>
                        ) : (
                          buyerInfo?.name ?? '—'
                        )}
                      </td>

                      <td className="text-right manage-qty-cell">
                        {isEditing ? (
                          <input
                            type="number"
                            min="1"
                            className="manage-cell-input manage-cell-input--num"
                            value={draft.qty}
                            onChange={(e) => setDraft({ ...draft, qty: e.target.value })}
                          />
                        ) : (
                          `${Number(displayQty).toLocaleString()}개`
                        )}
                      </td>

                      <td className="text-center">
                        <div className="manage-row-actions">
                          {isEditing ? (
                            <>
                              <button type="button" className="manage-edit-btn" onClick={() => saveEdit(row)}>
                                저장
                              </button>
                              <button type="button" className="manage-cancel-btn" onClick={resetEdit}>
                                취소
                              </button>
                            </>
                          ) : (
                            <button type="button" className="manage-edit-btn" onClick={() => startEdit(row)}>
                              수정
                            </button>
                          )}
                          <button type="button" className="manage-delete-btn" onClick={() => handleDelete(row.id)}>
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default OutboundManage;