import { api } from "../../../api/axios";

export async function fetchManageList(path, page, size) {
  const { data } = await api.get(path, { params: { page, size } });
  const list = data?.data?.items;
  if (!Array.isArray(list))
    throw new Error("목록 응답 형식이 올바르지 않습니다.");
  return list;
}

export async function fetchManageRows(path, page, size, selectedId) {
  if (selectedId === null) return fetchManageList(path, page, size);
  if (!/^[1-9]\d*$/.test(selectedId)) return [];

  try {
    const { data } = await api.get(`${path}/${selectedId}`);
    if (!data?.data) throw new Error("단건 응답 형식이 올바르지 않습니다.");
    return [data.data];
  } catch (error) {
    if (error.response?.status === 404) return [];
    throw error;
  }
}
