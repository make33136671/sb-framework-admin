/**
 * 多语言 key 完整性审计。
 *
 * 扫描 5 个应用里所有 `$t('xxx')` 字面量调用，与语言包实际定义的 key 比对，
 * 报告每个应用在 zh-CN / en-US 下缺失的 key。缺 key 时页面上会直接渲染
 * 原始 key 字符串（如 `common.action`），是线上可见的缺陷。
 *
 * 用法：node scripts/check-i18n-keys.mjs [--strict]
 *   --strict  存在缺失时以非 0 退出，可用于 CI / pre-commit。
 *
 * 关键约定（见 packages/locales/src/message-loaders.ts 的
 * loadLocalesMapFromDir）：**JSON 文件名即命名空间**。例如
 * `langs/zh-CN/system.json` 里的 `{ menu: { name: "名称" } }`
 * 解析为 `system.menu.name`；若文件误命名为 `system-menu.json`，
 * key 会变成 `system-menu.menu.name`，永远匹配不上代码里的调用。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const APPS = [
  'web-antd',
  'web-antdv-next',
  'web-ele',
  'web-naive',
  'web-tdesign',
];
const LOCALES = ['zh-CN', 'en-US'];

/** 把嵌套 JSON 展平为 a.b.c 形式（数组按不可再分处理）。 */
function flatten(obj, prefix, out) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flatten(v, key, out);
    } else {
      out.add(key);
    }
  }
  return out;
}

/** 收集某语言目录下所有 JSON 的 key，文件名作为命名空间前缀。 */
function collectLocaleKeys(dir) {
  const out = new Set();
  const walk = (d) => {
    let names;
    try {
      names = readdirSync(d);
    } catch {
      return; // 目录不存在视为无该语言资源
    }
    for (const n of names) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) {
        walk(p);
      } else if (n.endsWith('.json')) {
        try {
          flatten(
            JSON.parse(readFileSync(p, 'utf8')),
            basename(n, '.json'),
            out,
          );
        } catch {
          // 损坏的 JSON 交由 lint/构建报错，这里跳过
        }
      }
    }
  };
  walk(dir);
  return out;
}

/** 收集代码中 `$t('literal')` 形式的 key。 */
function collectUsedKeys(root) {
  const used = new Set();
  const literal = /\$t\(\s*['"]([a-zA-Z0-9._-]+)['"]/g;
  const walk = (d) => {
    let names;
    try {
      names = readdirSync(d);
    } catch {
      return;
    }
    for (const n of names) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) {
        if (n !== 'node_modules') walk(p);
      } else if (/\.(vue|ts)$/.test(n)) {
        const src = readFileSync(p, 'utf8');
        for (const m of src.matchAll(literal)) used.add(m[1]);
      }
    }
  };
  walk(root);
  return used;
}

const coreKeys = Object.fromEntries(
  LOCALES.map((lang) => [
    lang,
    collectLocaleKeys(`packages/locales/src/langs/${lang}`),
  ]),
);

let hasMissing = false;
for (const app of APPS) {
  const used = collectUsedKeys(`apps/${app}/src`);
  const parts = [`${app.padEnd(15)} key=${String(used.size).padStart(3)}`];

  for (const lang of LOCALES) {
    const all = new Set([
      ...coreKeys[lang],
      ...collectLocaleKeys(`apps/${app}/src/locales/langs/${lang}`),
    ]);
    const missing = [...used]
      .filter((k) => !all.has(k))
      .toSorted((a, b) => a.localeCompare(b));
    parts.push(
      `${lang}:${missing.length === 0 ? 'ok' : `缺 ${missing.length}`}`,
    );
    if (missing.length > 0) {
      hasMissing = true;
      parts.push(`\n  ${lang} missing: ${missing.join(', ')}`);
    }
  }
  console.log(parts.join('  '));
}

if (hasMissing && process.argv.includes('--strict')) {
  process.exitCode = 1;
}
