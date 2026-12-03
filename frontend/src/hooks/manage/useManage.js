import React, { useCallback, useEffect, useState } from 'react'

const useManage = ({ fetchList, pageSize=20 }) => {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const list = await fetchList(page, pageSize);
      setItems(list);
      return true;
    } catch {
      setErrorMsg("데이터를 불러오지 못했습니다.")
      return false;
    } finally {
      setLoading(false);
    }
  }, [fetchList, page, pageSize]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const execRequest = async (request, failText) => {
    setErrorMsg("");

    try {
      await request();
    } catch {
      setErrorMsg(failText);
      return false;
    }

    await loadData();
    return true;
  }

  const hasNext = () => items.length === pageSize;

  return {
    items,
    setItems,
    page,
    setPage,
    pageSize,
    errorMsg,
    setErrorMsg,
    loading,
    loadData,
    execRequest,
    hasNext
  }
}

export default useManage;