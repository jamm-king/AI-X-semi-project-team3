import { useCallback, useEffect, useRef, useState } from "react";

const useManage = ({ fetchData, emptyData, pageSize = 20 }) => {
  const [items, setItems] = useState(emptyData);
  const [page, setPage] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const latestRequest = useRef(0);
  const refreshCurrentPage = useRef(null);

  const loadData = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setErrorMsg("");

    try {
      const data = await fetchData(page, pageSize);
      if (requestId !== latestRequest.current) return false;
      setItems(data);
      return true;
    } catch {
      if (requestId !== latestRequest.current) return false;
      setItems(emptyData);
      setErrorMsg("데이터를 불러오지 못했습니다.");
      return false;
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [fetchData, emptyData, page, pageSize]);

  useEffect(() => {
    refreshCurrentPage.current = loadData;
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
      latestRequest.current += 1;
      refreshCurrentPage.current = null;
    };
  }, [loadData]);

  const execRequest = async (request, failText) => {
    setErrorMsg("");

    try {
      await request();
    } catch {
      setErrorMsg(failText);
      return false;
    }

    await refreshCurrentPage.current?.();
    return true;
  };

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
  };
};

export default useManage;
