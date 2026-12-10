/**
 * 安装向导 API（docs/API_STANDARD.md）
 *
 * 走统一的 `api` 客户端（JSON 请求体 + 裸数据响应 + ProblemDetails 错误），
 * 不再手写 fetch、也不再解析 `{code,data,message}` 信封。
 *
 * 这些端点都是 `[AllowAnonymous]`，安装时没有 token 也能调用；
 * 安装完成后 Setup 控制器仍然存在（用于导出配置），语义不变。
 */
import { api } from '#/api/request';

/** 系统是否已安装 */
export async function checkSetupStatusApi(): Promise<{ installed: boolean }> {
  return api.get<{ installed: boolean }>('/admin/setup/status', {
    quiet: true,
    silent: true,
  });
}

/** 测试数据库连接 */
export async function testDatabaseApi(config: Record<string, any>) {
  return api.post('/admin/setup/testdatabase', config, { quiet: true });
}

/** 测试 Redis 连接 */
export async function testRedisApi(config: Record<string, any>) {
  return api.post('/admin/setup/testredis', config, { quiet: true });
}

/**
 * 安装前生成品牌 Logo（系统未安装时调用）。
 * 后端按产品名推导单字标并渲染品牌图标，返回 base64 预览图（与安装后 images/logo.png 一致）。
 */
export interface GeneratedLogoSpec {
  accentFrom: string;
  accentTo: string;
  darkBg: string;
  generatedAt: string;
  lightBg: string;
  monoColor: string;
  monogram: string;
  productCn: string;
  productEn: string;
}

export async function generateLogoApi(
  params: {
    productCn?: string;
    productEn?: string;
  } = {},
) {
  return api.post<{ logoBase64: string; spec: GeneratedLogoSpec }>(
    '/admin/setup/generatelogo',
    params,
    { quiet: true },
  );
}

/** 执行安装 */
export async function installApi(request: Record<string, any>) {
  return api.post('/admin/setup/install', request, {
    quiet: true,
    // 安装要建表 + 造种子数据，默认 10s 不够
    timeout: 180_000,
  });
}

/** 部署路径提示 */
export async function getDeployHintsApi() {
  return api.get<{
    adminPath: string;
    apiPath: string;
    h5Path: string;
    isDocker?: boolean;
    database?: {
      database: string;
      dbType: string;
      password: string;
      port: string;
      server: string;
      user: string;
    };
  }>('/admin/setup/deployhints', { quiet: true });
}
