import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/axios'; // axios 인스턴스 (요청 인터셉터가 Access Token 자동 첨부)
import './Manage.css'; // 공통 관리 페이지 스타일

const USE_MOCK = true; // 백엔드 미개발 시 목업 사용 여부
const PAGE_SIZE = 20;

const MOCK_PRODUCTS = [
  { id: 1, code: 'PRD-001', name: '히알루론산 수분 세럼' },
  { id: 2, code: 'PRD-002', name: '시카 진정 수분크림' },
  { id: 3, code: 'PRD-003', name: '약산성 폼클렌저' },
  { id: 4, code: 'PRD-004', name: '톤업 선크림' },
];

const MOCK_SELLERS = [{ id: 1, name: '뷰티원 코스메틱' }];

const MOCK_INBOUNDS = [
  { id: 104, date: '2026-11-24', product: MOCK_PRODUCTS[0], seller: MOCK_SELLERS[0], qty: 200 },
  { id: 103, date: '2026-11-21', product: MOCK_PRODUCTS[2], seller: MOCK_SELLERS[0], qty: 300 },
  { id: 102, date: '2026-11-18', product: MOCK_PRODUCTS[1], seller: MOCK_SELLERS[0], qty: 150 },
  { id: 101, date: '2026-11-15', product: MOCK_PRODUCTS[3], seller: MOCK_SELLERS[0], qty: 100 },
];

const today = () => new Date().toISOString().slice(0, 10);
const toDateInput = (v) => (v ? String(v).slice(0, 10) : today());
const sortDesc = (list) =>
  [...list].sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.id || 0) - (a.id || 0));
const isValidInput = (d, pId, q) => Boolean(d) && Boolean(pId) && Number.isFinite(Number(q)) && Number(q) > 0;

const InboundManage = () => {
  const [inbounds, setInbounds] = useState([]);
  const [products, setProducts] = useState(MOCK_PRODUCTS);
  const [sellers, setSellers] = useState(MOCK_SELLERS);
  const [page, setPage] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // 행 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  // 상단 신규 등록 전용 폼 상태
  const [date, setDate] = useState(today());
  const [productId, setProductId] = useState(String(MOCK_PRODUCTS[0].id));
  const [sellerId, setSellerId] = useState(String(MOCK_SELLERS[0].id));
  const [qty, setQty] = useState('');

  const findProduct = (id) => products.find((p) => Number(p.id) === Number(id)) || MOCK_PRODUCTS[0];
  const findSeller = (id) => sellers.find((s) => Number(s.id) === Number(id)) || MOCK_SELLERS[0];
  const resetEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  // 목업 모드면 로컬 실행, 아니면 실제 API 요청 후 목록 갱신
  const execRequest = async (mockFn, apiFn, failText) => {
    setErrorMsg('');
    if (USE_MOCK) return mockFn();
    try {
      await apiFn();
      await loadData();
    } catch {
      setErrorMsg(failText);
    }
  };

  // 입고·상품·매입처 목록 조회
  const loadData = useCallback(async () => {
    setErrorMsg('');
    if (USE_MOCK) {
      setProducts(MOCK_PRODUCTS);
      setSellers(MOCK_SELLERS);
      setInbounds((prev) => (prev.length ? prev : sortDesc(MOCK_INBOUNDS)));
      return;
    }
    try {
      const [inbRes, prodRes, sellRes] = await Promise.all([
        api.get('/inbound', { params: { page, size: PAGE_SIZE } }),
        api.get('/product', { params: { page: 0, size: 100 } }),
        api.get('/seller', { params: { page: 0, size: 100 } }),
      ]);
      const inbList = inbRes.data?.data ?? inbRes.data;
      const prodList = prodRes.data?.data ?? prodRes.data;
      const sellList = sellRes.data?.data ?? sellRes.data;
      if (!Array.isArray(inbList) || !Array.isArray(prodList) || !Array.isArray(sellList)) {
        throw new Error('배열 형식 응답 아님');
      }
      setInbounds(sortDesc(inbList));
      setProducts(prodList);
      setSellers(sellList);
      if (prodList[0]) setProductId((prev) => prev || String(prodList[0].id));
      if (sellList[0]) setSellerId((prev) => prev || String(sellList[0].id));
    } catch {
      setErrorMsg('데이터를 불러오지 못했습니다.');
    }
  }, [page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 상단 폼: 신규 입고 등록 (POST /inbound)
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isValidInput(date, productId, qty)) {
      return setErrorMsg('입고일, 상품, 수량을 올바르게 입력하세요.');
    }
    const numQty = Number(qty);
    const prodId = Number(productId);
    const sellId = Number(sellerId || sellers[0]?.id || 1);
    const payload = { date: `${date}T00:00:00`, productId: prodId, sellerId: sellId, qty: numQty };

    await execRequest(
      () => {
        const created = { id: Date.now(), date, product: findProduct(prodId), seller: findSeller(sellId), qty: numQty };
        setInbounds((prev) => sortDesc([created, ...prev]));
        setQty('');
      },
      async () => {
        await api.post('/inbound', { data: payload });
        setQty('');
      },
      '등록에 실패했습니다.'
    );
  };

  // 행 '수정' 클릭 시 읽기 전용 -> 수정 상태로 전환
  const startEdit = (row) => {
    setErrorMsg('');
    setEditingId(row.id);
    setDraft({
      date: toDateInput(row.date),
      productId: String(row.productId ?? row.product?.id ?? ''),
      sellerId: String(row.sellerId ?? row.seller?.id ?? sellers[0]?.id ?? '1'),
      qty: String(row.qty ?? ''),
    });
  };

  // 행 '저장' 클릭 시 수정 반영 (PUT /inbound)
  const saveEdit = async (row) => {
    if (!draft) return;
    if (!isValidInput(draft.date, draft.productId, draft.qty)) {
      return setErrorMsg('수정할 값을 확인하세요.');
    }
    const numQty = Number(draft.qty);
    const prodId = Number(draft.productId);
    const sellId = Number(draft.sellerId || 1);
    const payload = { id: row.id, date: `${draft.date}T00:00:00`, productId: prodId, sellerId: sellId, qty: numQty };

    await execRequest(
      () => {
        setInbounds((prev) =>
          sortDesc(
            prev.map((item) =>
              item.id === row.id
                ? { ...item, date: payload.date, product: findProduct(prodId), seller: findSeller(sellId), qty: numQty }
                : item
            )
          )
        );
        resetEdit();
      },
      async () => {
        await api.put('/inbound', { data: payload });
        resetEdit();
      },
      '수정에 실패했습니다.'
    );
  };

  // 행 '삭제' 클릭 시 삭제 처리 (DELETE /inbound/{inboundId})
  const handleDelete = async (id) => {
    await execRequest(
      () => {
        setInbounds((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) resetEdit();
      },
      async () => {
        await api.delete(`/inbound/${id}`);
        if (editingId === id) resetEdit();
      },
      '삭제에 실패했습니다.'
    );
  };

  const productOptions = products.map((p) => (
    <option key={p.id} value={p.id}>{p.code ? `${p.code} ${p.name}` : p.name}</option>
  ));
  const sellerOptions = sellers.map((s) => (
    <option key={s.id} value={s.id}>{s.name}</option>
  ));

  return (
    <section className="manage-page">
      {/* 페이지 헤더 */}
      <div className="manage-header">
        <h2 className="manage-title">입고 관리</h2>
        <p className="manage-desc">입고 내역을 등록·수정·삭제한다</p>
      </div>

      {errorMsg && <div className="manage-alert">{errorMsg}</div>}

      {/* 상단 신규 등록 전용 입력 폼 */}
      <form className="manage-form-card" onSubmit={handleCreate}>
        <div className="manage-form-grid">
          <div className="manage-field">
            <label className="manage-label">입고일</label>
            <input type="date" className="manage-input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="manage-field manage-field--wide">
            <label className="manage-label">상품</label>
            <select className="manage-select" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">상품 선택</option>
              {productOptions}
            </select>
          </div>
          {sellers.length > 0 && (
            <div className="manage-field">
              <label className="manage-label">매입처</label>
              <select className="manage-select" value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
                {sellerOptions}
              </select>
            </div>
          )}
          <div className="manage-field manage-field--narrow">
            <label className="manage-label">수량 (개)</label>
            <input type="number" min="1" className="manage-input" placeholder="200" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div className="manage-actions">
            <button type="submit" className="manage-submit-btn">등록</button>
          </div>
        </div>
      </form>

      {/* 기본 읽기 전용이며 '수정' 클릭 시 행 단위로 편집되는 입고 내역 테이블 */}
      <div className="manage-list-card">
        <div className="manage-list-header">
          <div>
            <h3 className="manage-list-title">입고 내역</h3>
            <span className="manage-list-count">총 {inbounds.length}건</span>
          </div>
          <div className="manage-pagination">
            <button type="button" className="manage-page-btn" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>이전</button>
            <span className="manage-page-info">{page + 1} 페이지</span>
            <button type="button" className="manage-page-btn" disabled={inbounds.length < PAGE_SIZE} onClick={() => setPage((p) => p + 1)}>다음</button>
          </div>
        </div>

        <div className="manage-table-wrap">
          <table className="manage-table">
            <thead>
              <tr>
                <th>입고일</th>
                <th>상품코드</th>
                <th>상품</th>
                {sellers.length > 0 && <th>매입처</th>}
                <th className="text-right">수량</th>
                <th className="text-center">관리</th>
              </tr>
            </thead>
            <tbody>
              {inbounds.length === 0 ? (
                <tr><td colSpan={sellers.length > 0 ? 6 : 5} className="manage-empty">입고 내역이 없습니다.</td></tr>
              ) : (
                inbounds.map((row) => {
                  const isEditing = editingId === row.id && draft;
                  const prodInfo = findProduct(isEditing ? draft.productId : row.productId ?? row.product?.id) || row.product;
                  const sellInfo = findSeller(isEditing ? draft.sellerId : row.sellerId ?? row.seller?.id) || row.seller;

                  return (
                    <tr key={row.id}>
                      <td>
                        {isEditing ? (
                          <input type="date" className="manage-cell-input" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                        ) : toDateInput(row.date)}
                      </td>
                      <td>{prodInfo?.code ?? '-'}</td>
                      <td>
                        {isEditing ? (
                          <select className="manage-cell-select" value={draft.productId} onChange={(e) => setDraft({ ...draft, productId: e.target.value })}>
                            {productOptions}
                          </select>
                        ) : (prodInfo?.name ?? '-')}
                      </td>
                      {sellers.length > 0 && (
                        <td>
                          {isEditing ? (
                            <select className="manage-cell-select" value={draft.sellerId} onChange={(e) => setDraft({ ...draft, sellerId: e.target.value })}>
                              {sellerOptions}
                            </select>
                          ) : (sellInfo?.name ?? '-')}
                        </td>
                      )}
                      <td className="text-right manage-qty-cell">
                        {isEditing ? (
                          <input type="number" min="1" className="manage-cell-input manage-cell-input--num" value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} />
                        ) : `${Number(row.qty ?? 0).toLocaleString()}개`}
                      </td>
                      <td className="text-center">
                        <div className="manage-row-actions">
                          {isEditing ? (
                            <>
                              <button type="button" className="manage-edit-btn" onClick={() => saveEdit(row)}>저장</button>
                              <button type="button" className="manage-cancel-btn" onClick={resetEdit}>취소</button>
                            </>
                          ) : (
                            <button type="button" className="manage-edit-btn" onClick={() => startEdit(row)}>수정</button>
                          )}
                          <button type="button" className="manage-delete-btn" onClick={() => handleDelete(row.id)}>삭제</button>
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

export default InboundManage;