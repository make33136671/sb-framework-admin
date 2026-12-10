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
