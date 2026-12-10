import { api } from '#/api/request';

export async function getList() {
  return api.get('/admin/backgroundtask/list');
}

export async function postStart(name: string) {
  return api.post('/admin/backgroundtask/start', { name });
}

export async function postStop(name: string) {
  return api.post('/admin/backgroundtask/stop', { name });
}

export async function postRestart(name: string) {
  return api.post('/admin/backgroundtask/restart', { name });
}

export async function postReloadParameters(name: string) {
  return api.post('/admin/backgroundtask/reloadparameters', { name });
}

export async function postRunOnce(name: string) {
  return api.post('/admin/backgroundtask/runonce', { name });
}

export async function getLogs(name: string, limit: number = 100) {
  return api.get('/admin/backgroundtask/getlogs', { params: { name, limit } });
}

export async function getLogList(params: {
  logLevel?: number;
  page: number;
  pageSize: number;
  source?: number;
  taskName?: string;
}) {
  return api.get('/admin/backgroundtask/loglist', { params });
}
