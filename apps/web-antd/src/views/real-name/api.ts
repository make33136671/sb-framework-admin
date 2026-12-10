import { api } from '#/api/request';

export async function getList(params: any) {
  return api.get('/admin/realname/list', { params });
}

export async function postApprove(id: number) {
  return api.post('/admin/realname/approve', { id });
}

export async function postReject(id: number, reason?: string) {
  return api.post('/admin/realname/reject', { id, reason });
}
