import { api } from '#/api/request';

export async function getList(params: any) {
  return api.get('/admin/manager/list', { params });
}

export async function getDetail(id: number) {
  return api.get('/admin/manager/detail', { params: { id } });
}

export async function postAdd(data: any) {
  return api.post('/admin/manager/add', data);
}

export async function postEdit(params: any) {
  return params.id ? api.post('/admin/manager/edit', params) : postAdd(params);
}

export async function postDel(id: any) {
  return api.del('/admin/manager/del', { params: { id } });
}

export async function getRoleList(params: any) {
  return api.get('/admin/manager/rolelist', { params });
}

export async function getRoleDetail(id: number) {
  return api.get('/admin/manager/roledetail', { params: { id } });
}

export async function postRoleAdd(data: any) {
  return api.post('/admin/manager/roleadd', data);
}

export async function postRoleEdit(params: any) {
  return params.id
    ? api.post('/admin/manager/roleedit', params)
    : postRoleAdd(params);
}

export async function postRoleDel(id: any) {
  return api.post('/admin/manager/roledel', { id });
}

export async function getParentList() {
  return api.get('/admin/manager/list', {
    params: { page: 1, pageSize: 1000 },
  });
}

export async function getAllMenuTree() {
  return api.get('/admin/menu/treelist', {
    params: { page: 1, pageSize: 1000 },
  });
}

export async function getRoleMenuIds(roleId: number) {
  return api.get('/admin/manager/getmenuids', { params: { roleId } });
}

export async function setRoleMenus(roleId: number, menuIds: number[]) {
  return api.post('/admin/manager/setmenus', {
    roleId,
    menuIds: menuIds.join(','),
  });
}

export async function resetGoogleCode(adminId: number) {
  return api.post('/admin/manager/resetgooglecode', { adminId });
}

export async function getRoleMenusDetail(roleId: number) {
  return api.get('/admin/manager/getmenusdetail', { params: { roleId } });
}

export async function addRoleMenu(roleId: number, menuId: number) {
  return api.post('/admin/manager/addmenu', { roleId, menuId });
}

export async function removeRoleMenu(roleId: number, menuId: number) {
  return api.post('/admin/manager/removemenu', { roleId, menuId });
}

export async function copyRoleMenus(fromRoleId: number, toRoleId: number) {
  return api.post('/admin/manager/copymenus', { fromRoleId, toRoleId });
}

export async function getRolesByMenu(menuId: number) {
  return api.get('/admin/manager/getrolesbymenu', { params: { menuId } });
}

export async function queryAdminRole(key: string) {
  return api.get('/admin/manager/queryadminrole', { params: { key } });
}
