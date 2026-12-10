#!/usr/bin/env node
/**
 * 上游可移植性分析：
 * 对上游 v5.7.0..upstream/main 的每个提交，判断它改动的文件在我们仓库里是否「原样未改」。
 *
 *   全部文件都未改过   → SAFE   可直接 cherry-pick，冲突风险低
 *   部分文件改过       → RISKY  可尝试，需人工解决冲突
 *   关键文件都改过     → SKIP   冲突密集，建议手动参考
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');

const run = (cmd) => {
  try {
    return execSync(cmd, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
};

// 1. 本地被改动过的文件集合（相对上游 v5.7.0 基线）
const changedLocally = new Set(
  run('git diff --name-only v5.7.0..HEAD').split('\n').filter(Boolean),
);
// 本地新增/删除的文件也算"动过"
run('git diff --name-only --diff-filter=A v5.7.0..HEAD')
  .split('\n')
  .filter(Boolean)
  .forEach((f) => changedLocally.add(f));
run('git diff --name-only --diff-filter=D v5.7.0..HEAD')
  .split('\n')
  .filter(Boolean)
  .forEach((f) => changedLocally.add(f));

// 2. 上游提交列表（排除 merge）
const raw = run(
  'git log --no-merges --format="%H\x1f%h\x1f%s" v5.7.0..upstream/main',
);
const commits = raw
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [sha, short, subject] = line.split('\x1f');
    return { sha, short, subject };
  });

// 3. 逐个提交判断
const results = [];
for (const c of commits) {
  const files = run(`git diff-tree --no-commit-id --name-only -r ${c.sha}`)
    .split('\n')
    .filter(Boolean);
  if (files.length === 0) continue;
  // 只关心我们仓库里存在的路径（playground/docs 等我们可能没有）
  const touched = files.filter(
    (f) => fs.existsSync(f) || changedLocally.has(f),
  );
  if (touched.length === 0) {
    results.push({
      ...c,
      verdict: 'NO-OVERLAP',
      files: files.length,
      touched: 0,
    });
    continue;
  }
  const conflicted = touched.filter((f) => changedLocally.has(f));
  let verdict;
  if (conflicted.length === 0) verdict = 'SAFE';
  else if (conflicted.length < touched.length) verdict = 'RISKY';
  else verdict = 'SKIP';
  results.push({
    ...c,
    verdict,
    files: files.length,
    touched: touched.length,
    conflicted,
  });
}

const groups = { SAFE: [], RISKY: [], SKIP: [], 'NO-OVERLAP': [] };
for (const r of results) groups[r.verdict].push(r);

console.log('上游提交总数(非merge):', commits.length);
console.log('  SAFE      :', groups.SAFE.length);
console.log('  RISKY     :', groups.RISKY.length);
console.log('  SKIP      :', groups.SKIP.length);
console.log('  NO-OVERLAP:', groups['NO-OVERLAP'].length);

fs.writeFileSync('docs/upstream-report.json', JSON.stringify(groups, null, 2));

// 输出 SAFE 清单（最值得 cherry-pick 的）
console.log('\n===== SAFE（我们完全没改动过相关文件，可安全移植）=====');
for (const r of groups.SAFE.slice(0, 60)) {
  console.log(`  ${r.short}  ${r.subject.slice(0, 90)}  [${r.touched}文件]`);
}
