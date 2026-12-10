import { useAppConfig } from '@vben/hooks';
import { useAccessStore } from '@vben/stores';

import { api } from '#/api/request';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

export async function executeSql(sql: string) {
  return api.post('/admin/sql/execute', { sql }, { quiet: true });
}

/**
 * 导出 CSV（浏览器直接下载，不经 api 客户端解析响应体）。
 * 走 JSON 请求体 —— 与后端 [FromBody] 契约一致，不再用 form-urlencoded。
 */
export function exportCsv(sql: string) {
  const accessStore = useAccessStore();

  void fetch(`${apiURL}/admin/sql/exportcsv`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessStore.accessToken}`,
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify({ sql }),
  })
    .then(async (res) => {
      if (!res.ok) {
        // 失败时后端返回 ProblemDetails（JSON），取出 detail 抛给调用方
        let detail = '导出失败';
        try {
          const problem = await res.json();
          detail = problem?.detail || problem?.title || detail;
        } catch {
          /* 非 JSON 响应，保留默认文案 */
        }
        throw new Error(detail);
      }
      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename=(.+)/);
      const fileName = match?.[1] ?? `query_${Date.now()}.csv`;
      return res.blob().then((blob) => ({ blob, fileName }));
    })
    .then(({ blob, fileName }) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(a.href);
    });
}
