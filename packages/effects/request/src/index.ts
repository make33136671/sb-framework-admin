// axios 从这里统一再导出：应用层不直接依赖 axios（避免出现第二个 axios 实例 / 两套拦截器）。
// 注意：axios 自 1.x 起只有 default 导出，`export *` 不转发 default，必须显式命名导出。
export * from './request-client';
export { default as axios } from 'axios';
export type { AxiosInstance } from 'axios';
