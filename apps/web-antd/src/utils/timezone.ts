import { setTimezoneHandler, useTimezoneStore, useUserStore } from '@vben/stores';

import { updateProfileApi } from '#/api/core/admin';

/**
 * 时区三级优先级（用户指定）：
 *   1. 用户手动选择（存后端 SB_Admin.TimeZone，跨设备跟随）
 *   2. 浏览器时区（dayjs.tz.guess()）
 *   3. 兜底 Asia/Shanghai
 *
 * 之所以不把「兜底上海」写进 store 默认值：store 初始化时如果写死上海，
 * 就永远走不到「浏览器时区」这一级。这里用 `serverTimeZone` 显式传入：
 *   undefined = 用户没设过（走浏览器时区）
 *   非空字符串 = 用户设过（直接用它）
 */

export const FALLBACK_TIME_ZONE = 'Asia/Shanghai';

/**
 * 解析出一个合法可用的时区：
 *   用户设置（且可用）> 浏览器时区（且可用）> Asia/Shanghai
 */
export function resolveTimeZone(serverTimeZone?: null | string): string {
  // 1. 用户手动设置过 → 优先
  if (serverTimeZone && isValidTimeZone(serverTimeZone)) {
    return serverTimeZone;
  }

  // 2. 浏览器时区
  try {
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (browserTz && isValidTimeZone(browserTz)) return browserTz;
  } catch {
    // 忽略，走兜底
  }

  // 3. 兜底
  return FALLBACK_TIME_ZONE;
}

/** 校验时区是否被运行环境识别（防止脏值导致格式化抛错） */
export function isValidTimeZone(tz: string): boolean {
  try {
    // 能被 Intl 接受即视为有效（构造成功即说明时区名合法）
    const formatter = new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return formatter.resolvedOptions().timeZone === tz;
  } catch {
    return false;
  }
}

/**
 * 应用时区到全局 store（所有时间组件都从这里取时区）。
 * 在登录成功、或用户修改时区后调用。
 */
export async function applyTimeZone(
  serverTimeZone?: null | string,
): Promise<string> {
  const tz = resolveTimeZone(serverTimeZone);
  const store = useTimezoneStore();
  await store.setTimezone(tz);
  return tz;
}

/**
 * 注册时区处理器 —— 让 `useTimezoneStore().setTimezone()` 能把选择**保存到后端**
 * `SB_Admin.TimeZone`（当前登录管理员）。
 *
 * ⚠️ 不注册的话，右上角时区弹窗里 `timezoneStore.setTimezone()` 的
 * `timezoneHandler.setTimezone?.(tz)` 是空操作 —— 只在本地 store 生效，
 * 刷新/换设备就丢了。
 *
 * 必须在 store 初始化后调用（bootstrap 的 initStores 之后）。
 */
export function installTimezoneHandler(): void {
  setTimezoneHandler({
    /**
     * 保存时区到后端：走 /admin/auth/updateprofile。
     * 后端契约：timeZone = IANA ID（如 Asia/Phnom_Penh）；空串 = 清空（回退浏览器时区）。
     */
    setTimezone: async (timezone: string) => {
      // ⚠️ 后端 updateprofile 是全量覆盖 name/nickname，必须把当前值原样带上，
      // 否则会把「姓名/昵称」清空。getinfo 返回的字段是 Name（首字母大写）。
      const info = useUserStore().userInfo as any;
      await updateProfileApi({
        name: info?.Name ?? info?.realName ?? '',
        nickname: info?.nickname ?? '',
        timeZone: timezone,
      });
    },
  });
}
