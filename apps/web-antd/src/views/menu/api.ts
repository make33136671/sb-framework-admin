import type { Recordable } from '@vben/types';

import { api } from '#/api/request';

export namespace SystemMenuApi {
  export const BadgeVariants = [
    'default',
    'destructive',
    'primary',
    'success',
    'warning',
  ] as const;
  export const BadgeTypes = ['dot', 'normal'] as const;
  export const MenuTypes = [
    'catalog',
    'menu',
    'embedded',
    'link',
    'button',
  ] as const;
  export interface SystemMenu {
    [key: string]: any;
    authCode: string;
    children?: SystemMenu[];
    component?: string;
    id: string;
    meta?: {
      activeIcon?: string;
      activePath?: string;
      affixTab?: boolean;
      affixTabOrder?: number;
      badge?: string;
      badgeType?: (typeof BadgeTypes)[number];
      badgeVariants?: (typeof BadgeVariants)[number];
      hideChildrenInMenu?: boolean;
      hideInBreadcrumb?: boolean;
      hideInMenu?: boolean;
      hideInTab?: boolean;
      icon?: string;
      iframeSrc?: string;
      ignoreKeepAlive?: boolean;
      keepAlive?: boolean;
      link?: string;
      maxNumOfOpenTab?: number;
      noBasicLayout?: boolean;
      openInNewWindow?: boolean;
      order?: number;
      orderNo?: number;
      query?: Recordable<any>;
      title?: string;
    };
    name: string;
    path: string;
    pid: string;
    redirect?: string;
    type: (typeof MenuTypes)[number];
  }
}

export async function addMenu(data: any) {
  return api.post('/admin/menu/add', data);
}

export async function updateMenu(
  id: any,
  field: string,
  value: boolean | number | string,
) {
  return api.post('/admin/menu/updatemenu', { id, field, value });
}

export async function getMenuTreeList() {
  // 树形视图需返回全部顶级菜单(后端默认 pageSize=10 会截断顶级菜单导致显示不全)
  return api.get('/admin/menu/treelist', {
    params: { page: 1, pageSize: 9999 },
  });
}

export async function getMenuList() {
  return api.get<Array<SystemMenuApi.SystemMenu>>('/admin/menu/all');
}

export async function getList(params: any) {
  return api.get('/admin/menu/list', { params });
}

export async function getDetail(id: number) {
  return api.get('/admin/menu/detail', { params: { id } });
}

export async function postAdd(data: any) {
  return api.post('/admin/menu/add', data);
}

export async function postEdit(params: any) {
  const hasId = params instanceof FormData ? params.has('id') : !!params.id;
  return hasId ? api.post('/admin/menu/edit', params) : postAdd(params);
}

export async function postDel(id: any) {
  return api.del('/admin/menu/del', { params: { id } });
}

export async function queryMenu(key: string) {
  return api.get('/admin/menu/querymenu', { params: { key } });
}
