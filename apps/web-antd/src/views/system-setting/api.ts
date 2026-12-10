import { api } from '#/api/request';

export async function getList(params: any) {
  return api.get('/admin/systemsetting/list', { params });
}

export async function getCategoryWithSettingList() {
  return api.get('/admin/systemsetting/getcategorywithsettinglist');
}

export async function getDetail(id: number) {
  return api.get('/admin/systemsetting/detail', { params: { id } });
}

export async function postAdd(data: any) {
  return api.post('/admin/systemsetting/add', data);
}

export async function postEdit(params: any) {
  return params.id
    ? api.post('/admin/systemsetting/edit', params)
    : postAdd(params);
}

export async function postSaveList(data: any[]) {
  // 新契约：[FromBody] { settings: [...] }，真正的 JSON 数组（不再是「JSON 字符串套 JSON 字符串」）
  return api.post('/admin/systemsetting/savelist', { settings: data });
}

export async function postDel(id: any) {
  return api.del('/admin/systemsetting/del', { params: { id } });
}

// ========== 系统设置分类 ==========

export async function getCategoryList(params: any) {
  return api.get('/admin/systemsettingcategory/list', { params });
}

export async function getCategoryDetail(id: number) {
  return api.get('/admin/systemsettingcategory/detail', { params: { id } });
}

export async function postCategoryAdd(data: any) {
  return api.post('/admin/systemsettingcategory/add', data);
}

export async function postCategoryEdit(params: any) {
  return params.id
    ? api.post('/admin/systemsettingcategory/edit', params)
    : postCategoryAdd(params);
}

export async function postCategoryDel(id: any) {
  return api.del('/admin/systemsettingcategory/del', { params: { id } });
}

export async function querySystemSetting(key: string) {
  return api.get('/admin/systemsetting/querysystemsetting', {
    params: { key },
  });
}

export async function queryCategoryList(key: string) {
  return api.get('/admin/systemsettingcategory/querysystemsettingcategory', {
    params: { key },
  });
}
