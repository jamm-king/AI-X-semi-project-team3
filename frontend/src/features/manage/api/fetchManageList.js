import { api } from "../../../api/axios";

export async function fetchManageList(path, page, size) {
  const { data } = await api.get(path, { params: { page, size } });
  const list = data?.data ?? data;
  if (!Array.isArray(list))
    throw new Error("목록 응답 형식이 올바르지 않습니다.");
  return list;
}
