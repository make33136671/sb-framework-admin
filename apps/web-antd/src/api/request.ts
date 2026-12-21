// axios 由 @vben/request 统一导出（应用不直接依赖 axios，避免出现第二个 axios 实例）
import type { AxiosInstance } from '@vben/request';

/**
 * SB Framework 唯一 API 入口（docs/API_REDESIGN_PLAN.md §6 第 1 条）。
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ AI 强约束：前端**只允许**用下面 6 个方法发请求，其它写法一律走不通：       │
 * │   api.get(url, { params })        GET    查询                            │
 * │   api.post(url, body)             POST   JSON 创建 / 动作               │
 * │   api.put(url, body)              PUT    JSON 全量替换                  │
 * │   api.patch(url, body)            PATCH  JSON 部分更新                  │
 * │   api.del(url, { params })        DELETE 删除（id 走 query，不带 body） │
 * │   api.upload(url, formData)       POST   multipart/form-data 文件上传   │
 * │                                                                          │
 * │ ✗ 没有 api.postForm / api.raw / 手写 axios / 手写 fetch                  │
 * │ ✗ 不存在 application/x-www-form-urlencoded（已彻底废除）                 │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * 响应契约（严格 RESTful）：
 *   - 成功：**裸数据**（无 {code,message,data} 信封）。分页统一 { items, total, page, pageSize }。
 *   - 失败：HTTP 4xx/5xx + RFC7807 `application/problem+json`：
 *       { type, title, status, detail, code, traceId, instance, timestamp, errors? }
 *     `detail` 面向用户（直接展示），`code` 面向程序（分支判断的唯一依据）。
 *   - 204 / 空响应体：解析为 undefined。
 *
 * 错误处理只有一处：本文件的响应拦截器。业务代码**不要**再配套写
 * `message.success` / `message.error`（会双弹提示）。
 */
import { useAppConfig } from '@vben/hooks';
import { preferences } from '@vben/preferences';
import { axios } from '@vben/request';
import { useAccessStore } from '@vben/stores';

import { message } from 'ant-design-vue';

/** 后端 ProblemDetails（RFC 7807 + SB 扩展字段） */
export interface ProblemDetails {
  /** 问题类型 URI，如 https://httpstatuses.io/409 */
  type?: string;
  /** 简短类别（中文） */
  title?: string;
  /** HTTP 状态码 */
  status: number;
  /** 面向用户的说明（中文），可直接展示 */
  detail?: string;
  /** 机器可读错误码（见后端 ApiCodes），前端据此分支 */
  code?: string;
  /** 链路追踪 id */
  traceId?: string;
  /** 请求路径 */
  instance?: string;
  /** 发生时间（UTC ISO8601） */
  timestamp?: string;
  /** 字段级校验明细，如 { "username": ["必填"] } */
  errors?: Record<string, string[]>;
  /** 其它扩展字段（如 SetupRequired 的 redirectUrl） */
  [key: string]: any;
}

/**
 * 业务错误：`problem` 携带完整 ProblemDetails，`status` / `code` 是常用字段的快捷方式。
 * 只有需要「按错误码走不同分支」时才 catch，其余情况拦截器已统一提示过。
 */
export class ApiError extends Error {
  readonly code: string;
  /** 本次失败是否已经由拦截器弹过提示（调用方可据此避免二次提示） */
  readonly notified: boolean;
  readonly problem: ProblemDetails;
  readonly status: number;

  constructor(problem: ProblemDetails, notified = false) {
    super(
      problem.detail || problem.title || `请求失败（HTTP ${problem.status}）`,
    );
    this.name = 'ApiError';
    this.status = problem.status;
    this.code = problem.code || '';
    this.problem = problem;
    this.notified = notified;
  }
}

/** 统一分页结构（对应后端 PagedResult<T>） */
export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  nextCursor?: null | string;
}

export interface ApiOptions {
  /**
   * 静默 loading 与成功提示（GET 默认 true，写操作默认 false）。
   * ⚠️ 只影响 loading / 成功 toast，**不影响错误提示** ——
   * 错误是否弹出只看 {@link silent}。否则登录这类 quiet 接口密码错了会「点了没反应」。
   */
  quiet?: boolean;
  /** 完全静默：连错误提示也不弹，调用方自行 try/catch */
  silent?: boolean;
  /** 中断信号（长耗时请求可取消） */
  signal?: AbortSignal;
  /**
   * 本次请求超时（毫秒），不传用默认 10s。
   * 长耗时接口（AI 生成、数据库备份/恢复等）必须显式调大，否则前端先超时、
   * 后端其实还在跑，表现为「前后端结论不一致」。
   */
  timeout?: number;
  /** 额外请求头（极少数场景） */
  headers?: Record<string, string>;
}

export interface ApiQueryOptions extends ApiOptions {
  params?: Record<string, any>;
}

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

const STATUS_TITLES: Record<number, string> = {
  400: '请求无效',
  401: '未认证',
  403: '无权限',
  404: '资源不存在',
  409: '冲突',
  415: '请求体格式不被支持',
  422: '业务规则不允许',
  429: '请求过于频繁',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务不可用',
};

function createClient(): AxiosInstance {
  const instance = axios.create({
    baseURL: apiURL,
    timeout: 10_000,
    // JSON 由 axios 自动序列化并带正确 Content-Type。
    // 上传时（FormData）在请求拦截器里删掉它，让浏览器自己带 boundary。
    headers: { 'Content-Type': 'application/json;charset=utf-8' },
  });

  // 请求拦截：注入 token / 语言
  instance.interceptors.request.use((config: any) => {
    const accessStore = useAccessStore();
    if (accessStore.accessToken) {
      config.headers.Authorization = `Bearer ${accessStore.accessToken}`;
    }
    config.headers['Accept-Language'] = preferences.app.locale;
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  });

  // 响应拦截：唯一的成功/失败判定点
  instance.interceptors.response.use(
    (response: any) => response,
    async (error: any) => {
      const config: any = error?.config ?? {};
      // 错误提示只看 silent：quiet 只负责「loading + 成功提示」，
      // 绝不能用来压制错误 —— 否则登录这类 quiet 接口密码错了会「点了没反应」。
      const silent = config._silent === true;

      const problem = await toProblemDetails(error);

      // 401：清 token，然后送用户回登录页（带 redirect 回跳）。
      // 以前这里只 setAccessToken(null) 就 throw —— 注释说「由上层处理」，
      // 但路由守卫只在「进入路由之前」跑，页面已经停下来后不会再触发，
      // 结果就是「提示登录已过期，但人留在原页面不跳」。
      if (problem.status === 401) {
        return handle401(problem, config, silent);
      }

      // 未安装：跳安装向导（保留历史行为：503 + code=SETUP_REQUIRED）
      if (problem.status === 503 && problem.code === 'SETUP_REQUIRED') {
        if (problem.redirectUrl) window.location.href = problem.redirectUrl;
        throw new ApiError(problem, false);
      }

      if (!silent) message.error(problem.detail || problem.title || '请求失败');

      throw new ApiError(problem, !silent);
    },
  );

  return instance;
}

/**
 * 401 后跳登录页（动态 import 防循环依赖：store/router 都 import api）。
 * 用 authStore.logout() 而非裸 router.replace：它会 resetAllStores + 清 token +
 * 带 redirect 回跳，并把「已在登录页」的情况排除（避免 redirect 层层嵌套）。
 */
async function redirectToLogin() {
  try {
    const { useAuthStore } = await import('#/store');
    const { router } = await import('#/router');
    // 已在登录页：不再跳（避免 resetAllStores 清掉登录页状态 / redirect 嵌套）
    if (router.currentRoute.value.path === '/auth/login') return;
    await useAuthStore().logout();
  } catch {
    // 跳转失败（router 未就绪等）不应影响错误抛出
  }
}

// ── 失败请求自动重试队列 ──────────────────────────────────────────────────
// 401 弹 modal 登录 → 登录成功后重放队列里的请求，让调用方无感拿到结果。
// 弹窗关闭 / 登录失败 → reject 所有 pending promise 并清空队列。

interface RetryQueueItem {
  resolve: (value: any) => void;
  reject: (reason: any) => void;
  config: any; // 原始 axios config（来自 error.config）
}

const retryQueue: RetryQueueItem[] = [];
let isRetrying = false;

/**
 * 入队一个因 401 失败的请求，返回 pending promise。
 * 登录成功后调用 {@link flushRetryQueue} 重放；弹窗关闭时调用 {@link clearRetryQueue} reject。
 */
function enqueueRetry(config: any): Promise<any> {
  return new Promise<any>((resolve, reject) => {
    retryQueue.push({ config, resolve, reject });
  });
}

/**
 * 重放所有待重试队列中的请求（登录成功后由 auth.ts 调用）。
 * 用 client 实例重发（请求拦截器自动注入新 token）；重放后再 401 直接失败不再入队。
 */
async function flushRetryQueue(): Promise<void> {
  if (isRetrying || retryQueue.length === 0) return;
  isRetrying = true;

  const items = [...retryQueue];
  retryQueue.length = 0; // 先清空，避免重入

  try {
    for (const item of items) {
      try {
        // 标记为重放请求（handle401 看到 _isRetry 就不再入队）
        const retryConfig = { ...item.config, _isRetry: true };
        // 重放：走 client 实例，请求拦截器会自动注入新 token
        const response = await client.request(retryConfig);
        item.resolve(response);
      } catch (err: any) {
        // 重放失败（包括再次 401）：直接 reject，不再入队
        const problem = await toProblemDetails(err);
        const silent = item.config._silent === true;
        if (!silent && problem.status !== 401) {
          message.error(problem.detail || problem.title || '请求失败');
        }
        item.reject(new ApiError(problem, !silent));
      }
    }
  } finally {
    isRetrying = false;
  }
}

/**
 * 清空重试队列：弹窗关闭 / 登录失败时调用，让所有 pending promise reject。
 */
function clearRetryQueue(): void {
  while (retryQueue.length > 0) {
    const item = retryQueue.shift();
    if (item) {
      item.reject(
        new ApiError(
          {
            status: 401,
            code: 'LOGIN_CANCELLED',
            title: '登录已取消',
            detail: '用户取消了重新登录',
          },
          false,
        ),
      );
    }
  }
}

/**
 * 统一处理 401：
 * - 已检查过权限（登录态下做异步操作）→ 弹登录框 + 入队等重试
 * - 否则 → 清 token + 跳登录页（兜底：首次进站、未登录等场景）
 *
 * ⚠️ 判断刻意**不看** `preferences.app.loginExpiredMode`：preferences 会持久化到
 * localStorage 且「缓存优先于代码配置」（defu 合并顺序），老用户缓存里该值是旧默认
 * 'page'，会盖掉代码里的 'modal' → 异步操作 401 时又跳回登录页。
 * `isAccessChecked` 不在 persist.pick 里（每次进站由路由守卫重新置 true），
 * 更可靠：true 就代表「用户已登录并生成了动态路由」。
 */
async function handle401(
  problem: ProblemDetails,
  config: any,
  silent: boolean,
): Promise<never> {
  const accessStore = useAccessStore();
  accessStore.setAccessToken(null);

  // 已登录（动态路由已生成）→ 弹登录框，不跳页
  if (accessStore.isAccessChecked) {
    // 已经是重放的请求 → 不再入队，直接失败
    if (config._isRetry === true) {
      if (!silent)
        message.error(problem.detail || '登录已过期，请重新登录');
      throw new ApiError(problem, !silent);
    }

    // 弹 modal（只弹一次：v-model:open 幂等）
    if (!accessStore.loginExpired) {
      accessStore.setLoginExpired(true);
    }

    // 入队，返回 pending promise；登录成功后 flushRetryQueue 会 resolve
    return enqueueRetry(config) as never;
  }

  // 兜底：跳登录页
  if (!silent) message.error(problem.detail || '登录已过期，请重新登录');
  void redirectToLogin();
  throw new ApiError(problem, !silent);
}

/** 把 axios error 规整成 ProblemDetails（网络错误 / 非 JSON 响应也覆盖） */
async function toProblemDetails(error: any): Promise<ProblemDetails> {
  const response = error?.response;

  if (!response) {
    return {
      status: 0,
      code: 'NETWORK_ERROR',
      title: '网络错误',
      detail:
        error?.code === 'ECONNABORTED'
          ? '请求超时，请稍后重试'
          : '无法连接服务器，请检查网络',
    };
  }

  const raw = response.data;

  if (raw && typeof raw === 'object' && !(raw instanceof Blob)) {
    return { ...raw, status: raw.status ?? response.status };
  }

  return {
    status: response.status,
    code: `HTTP_${response.status}`,
    title: STATUS_TITLES[response.status] || '请求失败',
    detail: `请求失败（HTTP ${response.status}）`,
  };
}

const client = createClient();

// ── 统一请求方法 ──────────────────────────────────────────────────────────
async function request<T = any>(
  method: 'DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT',
  url: string,
  data?: any,
  options?: ApiQueryOptions,
): Promise<T> {
  const silent = options?.silent ?? false;
  const quiet = silent || (options?.quiet ?? method === 'GET');
  let hideLoading: (() => void) | undefined;
  if (!quiet) hideLoading = message.loading('', 0);

  try {
    const config: any = {
      method,
      url,
      params: options?.params,
      signal: options?.signal,
      headers: options?.headers,
      _quiet: quiet,
      _silent: silent,
    };
    if (options?.timeout !== undefined) config.timeout = options.timeout;
    // DELETE / GET 不带请求体
    if (data !== undefined && method !== 'DELETE' && method !== 'GET') {
      config.data = data;
    }

    const response = await client.request(config);

    if (!quiet) message.success('操作成功');

    // 204 / 空响应体 → undefined
    if (
      response.status === 204 ||
      response.data === '' ||
      response.data === undefined
    ) {
      return undefined as T;
    }
    return response.data as T;
  } finally {
    hideLoading?.();
  }
}

export const api = {
  /** GET 查询（默认静默，无 loading / toast） */
  get<T = any>(url: string, options?: ApiQueryOptions): Promise<T> {
    return request<T>('GET', url, undefined, options);
  },

  /** POST 创建 / 动作（JSON 请求体） */
  post<T = any>(url: string, data?: any, options?: ApiOptions): Promise<T> {
    return request<T>('POST', url, data ?? {}, options);
  },

  /** PUT 全量替换（JSON 请求体） */
  put<T = any>(url: string, data?: any, options?: ApiOptions): Promise<T> {
    return request<T>('PUT', url, data ?? {}, options);
  },

  /** PATCH 部分更新（JSON 请求体） */
  patch<T = any>(url: string, data?: any, options?: ApiOptions): Promise<T> {
    return request<T>('PATCH', url, data ?? {}, options);
  },

  /** DELETE 删除（参数走 query，不带请求体） */
  del<T = any>(url: string, options?: ApiQueryOptions): Promise<T> {
    return request<T>('DELETE', url, undefined, options);
  },

  /**
   * 文件上传（multipart/form-data）。**唯一**允许 multipart 的入口，
   * 后端对应 action 必须标 `[AllowMultipart]` 且参数为 `IFormFile`。
   */
  upload<T = any>(
    url: string,
    formData: FormData,
    options?: ApiOptions,
  ): Promise<T> {
    return request<T>('POST', url, formData, options);
  },
};

export default api;

// ── 导出供 auth.ts / basic.vue 调用 ─────────────────────────────────────
export { clearRetryQueue, flushRetryQueue };
