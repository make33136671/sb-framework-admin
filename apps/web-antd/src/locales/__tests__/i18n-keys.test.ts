import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// vitest 的 root 是仓库根目录
const read = (p: string) => JSON.parse(readFileSync(resolve(p), 'utf8'));

const zhCommon = read('packages/locales/src/langs/zh-CN/common.json');
const enCommon = read('packages/locales/src/langs/en-US/common.json');
const zhSystem = read('apps/web-antd/src/locales/langs/zh-CN/system.json');
const enSystem = read('apps/web-antd/src/locales/langs/en-US/system.json');

// 文件名即命名空间（packages/locales/src/message-loaders.ts）
const build = (files: Record<string, any>) => ({ ...files });
const zhMsg = build({ common: zhCommon, system: zhSystem });
const enMsg = build({ common: enCommon, system: enSystem });

describe('i18n key resolution for menu pages', () => {
  it('zh-CN resolves the keys that used to render as raw keys', () => {
    expect(zhMsg.common.xianshi).toBe('显示');
    expect(zhMsg.common.yincang).toBe('隐藏');
    expect(zhMsg.common.action).toBe('操作');
    expect(zhMsg.system.menu.menu).toBe('菜单');
  });

  it('en-US resolves the same keys, including the ones added this round', () => {
    expect(enMsg.common.xianshi).toBe('Show');
    expect(enMsg.common.yincang).toBe('Hide');
    expect(enMsg.common.action).toBe('Action');
    expect(enMsg.system.menu.menu).toBe('Menu');
    expect(enMsg.system.menu.redirect).toBe('Redirect');
    expect(enMsg.system.menu.orderNo).toBe('Order');
    expect(enMsg.system.menu.ignoreKeepAlive).toBe('Ignore Keep Alive');
  });

  it('en-US system.menu is not double-nested', () => {
    expect(enMsg.system).not.toHaveProperty('system');
    expect(enMsg.system.menu).toBeTypeOf('object');
  });
});
