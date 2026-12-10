import { api } from '#/api/request';

export async function getInfo(options?: { silent?: boolean }) {
  return api.get('/admin/app/info', options);
}

export async function postRestart() {
  return api.post('/admin/app/restart', {}, { silent: true });
}

export async function postUploadApi(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/admin/app/uploadapi', formData, { silent: true });
}

export async function getDeployTargets() {
  return api.get('/admin/app/deploytargets');
}

export async function postUploadProject(key: string, file: File) {
  const formData = new FormData();
  formData.append('key', key);
  formData.append('file', file);
  return api.post('/admin/app/uploadproject', formData);
}

export async function getPreviewDeploy(
  target: string,
  filePath: string,
  fileName?: string,
) {
  return api.get('/admin/app/previewdeploy', {
    params: { target, filePath, fileName },
  });
}

export async function postCancelUpload(filePath: string) {
  const formData = new FormData();
  formData.append('filePath', filePath);
  return api.post('/admin/app/cancelupload', formData, { silent: true });
}

export async function postDeployApiByPath(
  filePath: string,
  fileName: string,
  fileSize: number,
  clearCache = false,
  keepConfig = true,
  keepLock = true,
) {
  const formData = new FormData();
  formData.append('filePath', filePath);
  formData.append('fileName', fileName);
  formData.append('fileSize', String(fileSize));
  formData.append('clearCache', String(clearCache));
  formData.append('keepConfig', String(keepConfig));
  formData.append('keepLock', String(keepLock));
  return api.post('/admin/app/deployapibypath', formData, { silent: true });
}

export async function postDeployProjectByPath(
  key: string,
  filePath: string,
  fileName: string,
  fileSize: number,
) {
  const formData = new FormData();
  formData.append('key', key);
  formData.append('filePath', filePath);
  formData.append('fileName', fileName);
  formData.append('fileSize', String(fileSize));
  return api.post('/admin/app/deployprojectbypath', formData);
}

export async function getDeployRecords(params: {
  page?: number;
  pageSize?: number;
  target?: string;
}) {
  return api.get('/admin/app/deployrecords', { params });
}

export async function postRollback(id: number) {
  const formData = new FormData();
  formData.append('id', String(id));
  return api.post('/admin/app/rollback', formData);
}

export async function postDeploy(
  uploadId: number,
  keepConfig = true,
  clearCache = false,
  keepLock = true,
) {
  const formData = new FormData();
  formData.append('uploadId', String(uploadId));
  formData.append('keepConfig', String(keepConfig));
  formData.append('clearCache', String(clearCache));
  formData.append('keepLock', String(keepLock));
  return api.post('/admin/app/deploy', formData, { silent: true });
}

export async function getUploadRecords(params: {
  page?: number;
  pageSize?: number;
  status?: string;
  target?: string;
}) {
  return api.get('/admin/app/uploadrecords', { params });
}
