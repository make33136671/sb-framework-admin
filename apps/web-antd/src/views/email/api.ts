import { api } from '#/api/request';

// ==================== SMTP 配置 ====================

export async function getEmailConfig() {
  return api.get('/admin/emailconfig/getconfig');
}

export async function saveEmailConfig(data: any) {
  return api.post('/admin/emailconfig/saveconfig', data);
}

// ==================== 邮件模板 ====================

export async function getEmailTemplates(page = 1, pageSize = 20) {
  return api.get('/admin/emailconfig/gettemplates', {
    params: { page, pageSize },
  });
}

export async function getEmailTemplate(id: number) {
  return api.get('/admin/emailconfig/gettemplate', { params: { id } });
}

export async function saveEmailTemplate(data: any) {
  return api.post('/admin/emailconfig/savetemplate', data);
}

// ==================== 邮件日志 ====================

export async function getEmailLogs(page = 1, pageSize = 20, status?: number) {
  return api.get('/admin/emailconfig/getlogs', {
    params: { page, pageSize, status },
  });
}

export async function getEmailLog(id: number) {
  return api.get('/admin/emailconfig/getlog', { params: { id } });
}
