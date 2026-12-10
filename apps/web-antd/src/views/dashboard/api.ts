import { api } from '#/api/request';

export function getOverview() {
  return api.get('/admin/dashboard/overview');
}

export function getMemberTrend(days = 30) {
  return api.get('/admin/dashboard/membertrend', { params: { days } });
}

export function getMemberDistribution() {
  return api.get('/admin/dashboard/memberdistribution');
}

export function getRecentLogins(limit = 10) {
  return api.get('/admin/dashboard/recentlogins', { params: { limit } });
}

export function getRecentMembers(limit = 10) {
  return api.get('/admin/dashboard/recentmembers', { params: { limit } });
}

export function getPendingRealNames(limit = 10) {
  return api.get('/admin/dashboard/pendingrealnames', { params: { limit } });
}

export function getLoginTrend(days = 7) {
  return api.get('/admin/dashboard/logintrend', { params: { days } });
}
