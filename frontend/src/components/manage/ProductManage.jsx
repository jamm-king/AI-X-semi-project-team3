import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../../api/axios'; // axios 인스턴스 (요청 인터셉터가 Access Token 자동 첨부)
import { AuthContext } from '../../contexts/AuthContext'; // 인증 상태 연동
import './Manage.css'; // 공통 관리 페이지 스타일

const USE_MOCK = true; // 백엔드 미개발 시 목업 데이터 사용 여부
const PAGE_SIZE = 20;
const CATEGORIES = ['스킨케어', '클렌징', '선케어', '메이크업', '기타'];

const MOCK_PRODUCTS = [
  { id: 1, product_code: 'PRD-001', name: '히알루론산 수분 세럼', category: '스킨케어', product_qty: 420, image: '' },
  { id: 2, product_code: 'PRD-002', name: '시카 진정 수분크림', category: '스킨케어', product_qty: 890, image: '' },
  { id: 3, product_code: 'PRD-003', name: '약산성 폼클렌저', category: '클렌징', product_qty: 180, image: '' },
  { id: 4, product_code: 'PRD-004', name: '톤업 선크림', category: '선케어', product_qty: 640, image: '' },
];

const ProductManage = () => {
  const { accessToken } = useContext(AuthContext); // 인증 컨텍스트 참조
  const createFileRef = useRef(null); // 상단 신규 등록용 로컬 파일 선택 ref
  const editFileRef = useRef(null); // 행 직접 수정용 로컬 파일 선택 ref

  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  // 상단 신규 등록 폼 상태 (등록 전용)
  const [productCode, setProductCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  // 테이블 행 직접 수정 상태 (기본 읽기 전용 -> '수정' 클릭 시 해당 행만 편집)
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  const resetCreateForm = () => {
    setProductCode('');
    setName('');
    setCategory(CATEGORIES[0]);
    setImageFile(null);
    setImagePreview('');
    if (createFileRef.current) createFileRef.current.value = '';
  };

  const resetEdit = () => {
    setEditingId(null);
    setDraft(null);
    if (editFileRef.current) editFileRef.current.value = '';
  };

  // 상품 목록 조회 (GET /product)
  const loadProducts = useCallback(async () => {
    setErrorMsg('');
    if (USE_MOCK) {
      setProducts((prev) => (prev.length ? prev : MOCK_PRODUCTS));
      return;
    }
    try {
      const res = await api.get('/product', { params: { page, size: PAGE_SIZE } });
      const list = res.data?.data ?? res.data;
      if (!Array.isArray(list)) throw new Error('배열 형식 아님');
      setProducts(list);
    } catch {
      setErrorMsg('상품 목록을 불러오지 못했습니다.');
    }
  }, [page, accessToken]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // 상단 폼: 로컬 이미지 파일 선택
  const handleCreateFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  // 상단 폼: 신규 상품 등록 (POST /product)
  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!productCode.trim() || !name.trim() || !category) {
      return setErrorMsg('상품코드, 상품명, 카테고리를 입력하세요.');
    }

    const payload = {
      product_code: productCode.trim(),
      name: name.trim(),
      category,
      image: imagePreview || null,
    };

    if (USE_MOCK) {
      setProducts((prev) => [{ id: Date.now(), ...payload, product_qty: 0 }, ...prev]);
      resetCreateForm();
      return;
    }

    try {
      const body = imageFile
        ? (() => {
            const fd = new FormData();
            fd.append('product_code', payload.product_code);
            fd.append('name', payload.name);
            fd.append('category', payload.category);
            fd.append('image', imageFile);
            return fd;
          })()
        : { data: payload };
      await api.post('/product', body);
      resetCreateForm();
      await loadProducts();
    } catch {
      setErrorMsg('상품 등록에 실패했습니다.');
    }
  };

  // 행 '수정' 클릭 시 해당 행을 직접 수정 모드로 전환
  const startEdit = (row) => {
    setErrorMsg('');
    setEditingId(row.id);
    setDraft({
      product_code: row.product_code ?? row.code ?? '',
      name: row.name ?? '',
      category: row.category || CATEGORIES[0],
      image: row.image ?? '',
      file: null,
    });
  };

  // 수정 중인 행의 로컬 이미지 파일 변경
  const handleEditFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDraft((prev) => (prev ? { ...prev, file, image: URL.createObjectURL(file) } : prev));
  };

  // 수정 중인 행의 '저장' 클릭 시 수정 반영 (PUT /product)
  const saveEdit = async (row) => {
    if (!draft) return;
    setErrorMsg('');
    if (!draft.product_code.trim() || !draft.name.trim() || !draft.category) {
      return setErrorMsg('수정할 상품코드, 상품명, 카테고리를 확인하세요.');
    }

    const payload = {
      id: row.id,
      product_code: draft.product_code.trim(),
      name: draft.name.trim(),
      category: draft.category,
      image: draft.image || null,
    };

    if (USE_MOCK) {
      setProducts((prev) =>
        prev.map((item) => (item.id === row.id ? { ...item, ...payload } : item))
      );
      resetEdit();
      return;
    }

    try {
      const body = draft.file
        ? (() => {
            const fd = new FormData();
            fd.append('id', String(row.id));
            fd.append('product_code', payload.product_code);
            fd.append('name', payload.name);
            fd.append('category', payload.category);
            fd.append('image', draft.file);
            return fd;
          })()
        : { data: payload };
      await api.put('/product', body);
      resetEdit();
      await loadProducts();
    } catch {
      setErrorMsg('상품 수정에 실패했습니다.');
    }
  };

  // 행 '삭제' 클릭 시 상품 삭제 (DELETE /product/{productId})
  const handleDelete = async (id) => {
    setErrorMsg('');
    if (USE_MOCK) {
      setProducts((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) resetEdit();
      return;
    }
    try {
      await api.delete(`/product/${id}`);
      if (editingId === id) resetEdit();
      await loadProducts();
    } catch {
      setErrorMsg('상품 삭제에 실패했습니다.');
    }
  };

  return (
    <section className="manage-page">
      {/* 페이지 헤더 */}
      <div className="manage-header">
        <h2 className="manage-title">상품 관리</h2>
        <p className="manage-desc">상품을 등록·조회·수정·삭제한다. 현재 재고는 입고·출고 내역으로 자동 계산된다.</p>
      </div>

      {errorMsg && <div className="manage-alert">{errorMsg}</div>}

      {/* 상단 신규 등록 전용 입력줄 */}
      <form className="manage-form-card" onSubmit={handleCreate}>
        <div className="manage-form-grid">
          <div className="manage-field">
            <label className="manage-label">이미지 (선택)</label>
            <div className="manage-img-picker">
              {imagePreview ? (
                <img src={imagePreview} alt="상품 미리보기" className="manage-thumb" />
              ) : (
                <span className="manage-thumb-placeholder">사진</span>
              )}
              <button type="button" className="manage-file-btn" onClick={() => createFileRef.current?.click()}>
                이미지 선택
              </button>
              <input
                ref={createFileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleCreateFile}
              />
            </div>
          </div>

          <div className="manage-field">
            <label className="manage-label">상품코드</label>
            <input
              type="text"
              className="manage-input"
              placeholder="예: PRD-005"
              value={productCode}
              onChange={(e) => setProductCode(e.target.value)}
            />
          </div>

          <div className="manage-field manage-field--wide">
            <label className="manage-label">상품명</label>
            <input
              type="text"
              className="manage-input"
              placeholder="예: 콜라겐 탄력 아이크림"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="manage-field">
            <label className="manage-label">카테고리</label>
            <select
              className="manage-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="manage-actions">
            <button type="submit" className="manage-submit-btn">등록</button>
          </div>
        </div>
      </form>

      {/* 기본 읽기 전용이며 행의 '수정' 클릭 시 해당 행에서 바로 수정하는 상품 목록 */}
      <div className="manage-list-card">
        <div className="manage-list-header">
          <div>
            <h3 className="manage-list-title">상품 목록</h3>
            <span className="manage-list-count">총 {products.length}개</span>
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
              disabled={products.length < PAGE_SIZE}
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
                <th>이미지</th>
                <th>상품코드</th>
                <th>상품명</th>
                <th>카테고리</th>
                <th className="text-right">현재 재고</th>
                <th className="text-center">관리</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan="6" className="manage-empty">
                    등록된 상품이 없습니다.
                  </td>
                </tr>
              ) : (
                products.map((row) => {
                  const isEditing = editingId === row.id && draft;
                  const codeText = row.product_code ?? row.code ?? '-';
                  const stockQty = row.product_qty ?? row.qty ?? 0;

                  return (
                    <tr key={row.id}>
                      <td>
                        {isEditing ? (
                          <div className="manage-img-picker">
                            {draft.image ? (
                              <img src={draft.image} alt="수정 미리보기" className="manage-thumb" />
                            ) : (
                              <span className="manage-thumb-placeholder">사진</span>
                            )}
                            <button
                              type="button"
                              className="manage-file-btn"
                              onClick={() => editFileRef.current?.click()}
                            >
                              변경
                            </button>
                            <input
                              ref={editFileRef}
                              type="file"
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={handleEditFile}
                            />
                          </div>
                        ) : row.image ? (
                          <img src={row.image} alt={row.name} className="manage-thumb" />
                        ) : (
                          <span className="manage-thumb-placeholder">사진</span>
                        )}
                      </td>

                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            className="manage-cell-input"
                            value={draft.product_code}
                            onChange={(e) => setDraft({ ...draft, product_code: e.target.value })}
                          />
                        ) : (
                          codeText
                        )}
                      </td>

                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            className="manage-cell-input"
                            value={draft.name}
                            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          />
                        ) : (
                          row.name
                        )}
                      </td>

                      <td>
                        {isEditing ? (
                          <select
                            className="manage-cell-select"
                            value={draft.category}
                            onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                          >
                            {CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        ) : (
                          row.category || '-'
                        )}
                      </td>

                      <td className="text-right manage-qty-cell">
                        {Number(stockQty).toLocaleString()}개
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

export default ProductManage;