import React, { useEffect, useState } from 'react'

const ProductManage = () => {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);

  const fetchData = useEffect(() => {
    
  }, [page]);

  return (
    <div>
      <h1>상품 관리</h1>
      <p>상품을 등록, 조회 수정, 삭제한다. 현재 재고는 입고, 출고 내역으로 자동 계산된다</p>
      <form>
        <label>이미지(선택)<input type="file"></input></label>
        <label>상품코드<input type="text"></input></label>
        <label>상품명<input type="text"></input></label>
        <label>카테고리<input type="text"></input></label>
      </form>
      <div>
        <h2>상품 목록</h2>
        <table>
          <thead>
            <tr>
              <td>이미지</td>
              <td>상품코드</td>
              <td>상품명</td>
              <td>카테고리</td>
              <td>현재 재고</td>
              <td>관리</td>
            </tr>
          </thead>
          <tbody>
            <form></form>
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default ProductManage