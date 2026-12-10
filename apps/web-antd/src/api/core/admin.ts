import type { UserInfo } from '@vben/types';

import { api } from '#/api/request';

/** 兼容旧业务 import { uploadFileApi } from '#/api/core/admin' */

export namespace AdminApi {
  export interface LoginParams {
    password?: string;
    username?: string;
    totpCode?: string;
  }

  export interface LoginResult {
    accessToken: string;
    userInfo?: UserInfo;
  }

  export interface RefreshTokenResult {
    data: string;
    status: number;
  }
}

export async function loginApi(data: AdminApi.LoginParams) {
  return api.post<AdminApi.LoginResult>('/admin/auth/login', data, {
    quiet: true,
  });
}

export async function getAdminInfoApi() {
  return api.get<UserInfo>('/admin/auth/getinfo');
}

export async function refreshTokenApi() {
  return api.post<AdminApi.RefreshTokenResult>('/admin/auth/login');
}

export async function logoutApi() {
  return api.post('/admin/auth/logout', {}, { quiet: true });
}

export async function getAccessCodesApi() {
  return api.get<string[]>('/admin/auth/codes');
}

export async function changePasswordApi(data: {
  newPassword: string;
  oldPassword: string;
}) {
  return api.post('/admin/auth/changepassword', data);
}

export async function changeAvatarApi(avatar: string) {
  return api.post('/admin/auth/changeavatar', { avatar });
}

export async function updateProfileApi(data: {
  name: string;
  nickname: string;
}) {
  return api.post('/admin/auth/updateprofile', data);
}

export async function getGoogleCodeInfoApi() {
  return api.get('/admin/auth/getgooglecodeinfo');
}

export async function getGoogleCodeQRApi() {
  return api.get('/admin/auth/getgooglecodeqr');
}

export async function bindGoogleCodeApi(googleCode: string, password: string) {
  return api.post('/admin/auth/postbindgooglecode', {
    code: googleCode,
    password,
  });
}

export async function unbindGoogleCodeApi(totpCode: string, password: string) {
  return api.post('/admin/auth/unbindgooglecode', { totpCode, password });
}

export { directUploadApi as uploadFileApi } from '#/api/core/upload';
