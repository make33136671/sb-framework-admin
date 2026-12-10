import { api } from '#/api/request';

export async function getCacheInfo() {
  return api.get('/admin/app/cacheinfo');
}

export async function postClearAllCache() {
  return api.post('/admin/app/clearallcache', {});
}

export async function postClearCacheByPrefix(prefix: string) {
  return api.post('/admin/app/clearcachebyprefix', { prefix });
}
