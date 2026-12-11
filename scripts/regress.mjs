/**
 * 测试环境回归：登录 → 逐页巡检 → 关键交互。
 *
 * 为什么落盘：本轮改动（oxc 工具链 / cascade layers / shadcn v4 / 多语言）
 * 每次都要「构建 → 部署 → 浏览器实测」，之前每轮都是临时脚本事后删掉。
 * 固化成脚本后，同样的判定标准可以重跑，不依赖记忆。
 *
 * 用法：
 *   node scripts/regress.mjs                      # 默认测 110 测试环境
 *   node scripts/regress.mjs --base http://x:9300
 *   node scripts/regress.mjs --json               # 机器可读输出
 *
 * 判定标准（任一不满足即 FAIL）：
 *   1. 登录成功进入应用
 *   2. 每个路由都能渲染出正文（textLen > 60 且不含 404 提示）
 *   3. 页面不残留未翻译的 i18n key（如 common.xxx / system.xxx / xianshi）
 *   4. 无未捕获的运行时错误
 *   5. 抽屉/弹窗能打开、按 Escape 能关闭
 *
 * 注意：antd 按钮文案会被自动插入空格（「编 辑」），匹配时要先去掉空白；
 * vben 的抽屉用 SheetContent，没有 data-slot="dialog-content"，
 * 判断弹窗存在应看 role="dialog" + 实际高度。
 */
import process from 'node:process';

import { chromium } from 'playwright';

const ARGS = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = ARGS.indexOf(`--${name}`);
  return i !== -1 && ARGS[i + 1] ? ARGS[i + 1] : fallback;
};

const BASE = getArg('base', 'http://192.168.2.110:9300');
const USER = getArg('user', 'admin');
const PASS = getArg('pass', 'Admin@123456');
const JSON_OUT = ARGS.includes('--json');
const CHROMIUM = getArg(
  'chromium',
  process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
);

/** 我们的侧边栏实际路由（非 vben 模板路由，别照搬 upstream 的） */
const ROUTES = [
  '/dashboard/analytics',
  '/dashboard/workspace',
  '/member/list',
  '/member/tree',
  '/member/real-name',
  '/email/config',
  '/email/template',
  '/email/log',
  '/backup-receive/product',
  '/system/admin',
  '/system/role',
  '/system/menu',
  '/system/setting',
  '/system/devtools/background-task',
  '/system/devtools/ops',
  '/system/devtools/login-log',
  '/system/devtools/log-viewer',
  '/system/devtools/deploy',
  '/system/access-token',
  '/demos/ant-design',
];

/** 未翻译 key 的特征：命名空间点号串 + 拼音 key */
const RAW_KEY_RE =
  /\b(?:common|system|ui|page|authentication)\.[a-zA-Z0-9_.-]+/g;
const PINYIN_KEY_RE = /\b(?:xianshi|yincang)\b/g;

const problems = [];
const errors = [];

function record(kind, detail) {
  problems.push({ kind, detail });
}

const browser = await chromium.launch({
  executablePath: CHROMIUM,
  args: ['--no-sandbox'],
});

try {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();

  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));

  // ---- 登录 ----
  await page.goto(`${BASE}/auth/login`, {
    waitUntil: 'networkidle',
    timeout: 60_000,
  });
  await page.fill('input[name="username"]', USER);
  await page.fill('input[name="password"]', PASS);
  // 登录按钮可能有多个（手机号/扫码），取最后一个「登录」
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(
      (b) => b.innerText.trim() === '登录',
    );
    btns.at(-1)?.click();
  });
  await page.waitForURL((u) => !u.href.includes('#/auth/login'), {
    timeout: 30_000,
  });

  // ---- 逐页巡检 ----
  let pageOk = 0;
  for (const route of ROUTES) {
    try {
      await page.goto(`${BASE}/#${route}`, {
        waitUntil: 'networkidle',
        timeout: 45_000,
      });
      await page.waitForTimeout(650);
      const result = await page.evaluate(
        ([rawSrc, pinyinSrc]) => {
          const text = document.body.innerText;
          const raw = [
            ...(text.match(new RegExp(rawSrc, 'g')) ?? []),
            ...(text.match(new RegExp(pinyinSrc, 'g')) ?? []),
          ];
          return {
            len: text.replaceAll(/\s+/g, ' ').length,
            notFound: /404|页面不存在/i.test(text),
            raw: [...new Set(raw)],
          };
        },
        [RAW_KEY_RE.source, PINYIN_KEY_RE.source],
      );

      if (result.len <= 60 || result.notFound) {
        record('page', `${route} 未正常渲染 (len=${result.len})`);
      } else if (result.raw.length > 0) {
        record('i18n', `${route} 残留原始 key: ${result.raw.join(', ')}`);
      } else {
        pageOk += 1;
      }
    } catch (error) {
      record('page', `${route} 加载失败: ${error.message.slice(0, 100)}`);
    }
  }

  // ---- 关键交互：抽屉打开 / Escape 关闭 ----
  await page.goto(`${BASE}/#/system/menu`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  // 先切到树型视图，Tree.vue 才渲染「新增菜单」按钮
  await page.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) => /树型视图/.test(b.textContent ?? ''))
      ?.click();
  });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    [...document.querySelectorAll('button.ant-btn-primary')]
      .find((b) => b.querySelector('svg'))
      ?.click();
  });
  await page.waitForTimeout(2000);

  const visibleDialogs = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('[role="dialog"]')].filter(
          (d) => d.getBoundingClientRect().height > 0,
        ).length,
    );

  const opened = await visibleDialogs();
  if (opened === 0) {
    record('dialog', '抽屉未能打开');
  } else {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
    if ((await visibleDialogs()) !== 0) {
      record('dialog', 'Escape 未能关闭抽屉');
    }
  }

  if (errors.length > 0) {
    record('runtime', `运行时错误: ${[...new Set(errors)].join(' | ')}`);
  }

  // ---- 输出 ----
  const summary = {
    base: BASE,
    pages: { ok: pageOk, total: ROUTES.length },
    problems,
    pass: problems.length === 0,
  };

  if (JSON_OUT) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`目标: ${BASE}`);
    console.log(`页面: ${pageOk}/${ROUTES.length} 正常`);
    if (problems.length === 0) {
      console.log('结果: PASS（无原始 key 残留、无运行时错误、抽屉交互正常）');
    } else {
      console.log(`结果: FAIL（${problems.length} 项问题）`);
      for (const p of problems) console.log(`  [${p.kind}] ${p.detail}`);
    }
  }

  if (!summary.pass) process.exitCode = 1;
} finally {
  await browser.close();
}
