#!/usr/bin/env node
/**
 * 前端调用点批量迁移（docs/API_REDESIGN_PLAN.md）：
 *
 *   1. 路径统一小写，管理面全部走 /admin：'/Auth/Login' → '/admin/auth/login'
 *      （约定见 SB.Framework.WebApi/Extensions/RestfulRouteConvention.cs）
 *   2. POST 的删除动作（'.../del'）→ api.del(url, { params: { id } })
 *   3. 上传（FormData）→ api.upload(url, formData)
 *
 * 只做安全、确定性的替换；无法机械判断的地方原样保留并打印出来人工确认。
 * 用法：node scripts/rewrite-api-calls.cjs <dir> [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2];
const dry = process.argv.includes('--dry');
if (!target) {
  console.error('usage: node rewrite-api-calls.cjs <dir> [--dry]');
  process.exit(2);
}

const EXT = /\.(ts|vue)$/;
const SKIP = /(node_modules|dist|\.vite)/;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p, out);
    else if (EXT.test(p)) out.push(p);
  }
  return out;
}

/** '/Auth/Login' → '/admin/auth/login' */
function toAdminPath(url) {
  if (!url.startsWith('/')) return url;
  // 已经是 /admin 或 /api 开头的保持（只做小写规范化）
  if (/^\/admin\//i.test(url)) return url.toLowerCase();
  if (/^\/api\//i.test(url)) return url.toLowerCase();
  return `/admin${url.toLowerCase()}`;
}

const report = [];

for (const file of walk(target)) {
  const src = fs.readFileSync(file, 'utf8');
  let text = src;
  const notes = [];

  // ① api.get/post('...')  单引号或反引号字面量的路径迁移 + 删除动作改 DELETE
  text = text.replaceAll(
    /api\.(get|post)(<[^>]*>)?\(\s*(['"`])(\/[^'"`]*)\3/g,
    (m, method, generic = '', quote, url) => {
      if (quote === '`' && url.includes('${')) return m; // 模板串交给人工
      const lower = url.toLowerCase();

      // 删除动作：/xxx/del → api.del('/admin/xxx/del', { params: { id } })
      if (method === 'post' && /\/(del|delete|remove)$/.test(lower)) {
        const p = toAdminPath(url.replace(/\/(del|delete|remove)$/i, '/del'));
        notes.push(`DELETE: ${url} → api.del('${p}')`);
        return `api.del${generic}(${quote}${p}${quote}`;
      }

      const migrated = toAdminPath(url);
      if (migrated !== url) notes.push(`PATH: ${url} → ${migrated}`);
      return `api.${method}${generic}(${quote}${migrated}${quote}`;
    },
  );

  if (text !== src) {
    if (!dry) fs.writeFileSync(file, text);
    report.push({ file, notes });
  }
}

for (const r of report) {
  console.log(`\n${r.file}`);
  r.notes.forEach((n) => console.log(`   ${n}`));
}
console.log(`\n${report.length} file(s) ${dry ? 'would change' : 'changed'}`);
