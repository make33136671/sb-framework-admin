import { api } from '#/api/request';

export async function getList(params: any) {
  return api.get('/admin/member/list', { params });
}

export async function getDetail(id: number) {
  return api.get('/admin/member/detail', { params: { id } });
}

export async function postAdd(data: any) {
  return api.post('/admin/member/add', data);
}

export async function postEdit(params: any) {
  return params.id ? api.post('/admin/member/edit', params) : postAdd(params);
}

export async function postDel(id: any) {
  return api.del('/admin/member/del', { params: { id } });
}

export async function postResetPassword(id: number, newPassword: string) {
  return api.post('/admin/member/resetpassword', { id, newPassword });
}

/**
 * 设置会员状态（封禁 / 解封）
 * @param status 0=正常（解封）/ 1=封禁
 */
export async function postSetStatus(id: number, status: number) {
  return api.post('/admin/member/setstatus', { id, status });
}

export async function getMemberTree(memberId: number) {
  return api.get('/admin/member/membertree', { params: { memberId } });
}

export async function getChildren(parentId?: number) {
  return api.get('/admin/member/children', {
    params: parentId === null || parentId === undefined ? {} : { parentId },
  });
}

export async function getSearch(keyword: string) {
  return api.get('/admin/member/search', { params: { keyword } });
}

/**
 * 推荐人下拉候选：一次性拉取较大上限的会员列表，交给 Select 本地过滤。
 * ApiComponent/api-select 只加载一次，不支持远程搜索，所以走全量 + showSearch。
 */
export async function getParentCandidates() {
  const data: any = await api.get('/admin/member/list', {
    params: { page: 1, pageSize: 1000 },
  });
  const list: any[] = data?.items ?? data?.data?.items ?? [];
  return list.map((m: any) => ({
    label: `${m.username}${m.name ? `（${m.name}）` : ''}`,
    value: m.id,
  }));
}
