import type { UploadDetail } from './types';

import { ref } from 'vue';

import { useAppConfig } from '@vben/hooks';
import { useAccessStore } from '@vben/stores';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

/**
 * 单文件直传 hook（XMLHttpRequest 实现，支持上传进度回调与 abort 取消）
 *
 * 跟 useChunkUpload 暴露相同形状（progress / status / errorMsg / upload / cancel）
 * 以便上层 SmartUpload 统一调度。
 */
export function useDirectUpload() {
  /** 上传进度 0-100 */
  const progress = ref(0);
  /** 当前状态 */
  const status = ref<'cancelled' | 'done' | 'error' | 'idle' | 'uploading'>(
    'idle',
  );
  /** 错误信息 */
  const errorMsg = ref('');

  let xhr: null | XMLHttpRequest = null;

  /**
   * 上传单个文件，成功返回服务端响应数据，失败/取消则 throw
   */
  async function upload(file: File): Promise<UploadDetail> {
    return new Promise((resolve, reject) => {
      progress.value = 0;
      status.value = 'uploading';
      errorMsg.value = '';

      xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append('file', file);

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          progress.value = Math.round((event.loaded / event.total) * 100);
        }
      });

      const req = xhr;
      req.addEventListener('load', () => {
        if (req.status >= 200 && req.status < 300) {
          // 成功：后端返回裸数据（UploadDetail），204 表示无响应体
          progress.value = 100;
          status.value = 'done';
          if (req.status === 204 || !req.responseText) {
            resolve(undefined as unknown as UploadDetail);
            return;
          }
          try {
            resolve(JSON.parse(req.responseText) as UploadDetail);
          } catch {
            status.value = 'error';
            errorMsg.value = '响应解析失败';
            reject(new Error(errorMsg.value));
          }
        } else {
          status.value = 'error';
          errorMsg.value = `HTTP ${req.status}`;
          reject(new Error(errorMsg.value));
        }
      });

      xhr.addEventListener('error', () => {
        status.value = 'error';
        errorMsg.value = '网络错误';
        reject(new Error(errorMsg.value));
      });

      xhr.addEventListener('abort', () => {
        status.value = 'cancelled';
        reject(new Error('已取消'));
      });

      const accessStore = useAccessStore();
      const token = accessStore.accessToken;
      // 必须与后端路由完全一致：小写 + /admin 前缀
      // （UploadController 是 [Route("admin/upload")] + [HttpPost("direct")]）。
      // 之前写成 `${apiURL}/Upload/Direct` 会打到 /Upload/Direct，
      // 该路径没有对应端点，被 nginx 兜底规则拒绝 → 前端表现为 405。
      xhr.open('POST', `${apiURL}/admin/upload/direct`);
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.send(formData);
    });
  }

  /**
   * 取消当前上传（abort XHR；onabort 回调会 reject 上传 Promise）
   */
  function cancel() {
    if (xhr) {
      xhr.abort();
      xhr = null;
    }
  }

  return { progress, status, errorMsg, upload, cancel };
}
