#!/bin/bash
# Fork 漂移审计 — 派生项目本地跑,检查跟 upstream 的差异
#
# 用法:
#   ./scripts/check-fork-drift.sh                  # 默认对比 upstream/main
#   ./scripts/check-fork-drift.sh upstream/dev     # 指定 ref
#
# 输出三类:
#   - MODIFIED  改了 upstream 已有的文件 → ⚠ 回流候选,review 是否要发 upstream PR
#   - ADDED     新增的派生项目文件 → 通常是业务,但 review 一遍排除"漏回流"的基座组件
#   - DELETED   派生项目删的文件 → ⚠ review 是否要在 upstream 也删,还是只是本地不要
#
# 目的:fork-style 派生模式下,改了 upstream 文件 git 不会提醒,长期累积变成回流债务。
# 这个脚本作为本地审计,每次 sprint / 大功能完成后跑一遍。

set -e
cd "$(dirname "$0")/.."

UPSTREAM_REF="${1:-upstream/main}"

if ! git rev-parse --verify "$UPSTREAM_REF" >/dev/null 2>&1; then
    # 没有 upstream remote = 当前是 upstream 本身(framework/admin),不是派生项目。静默退出,不报错。
    # 派生项目应该有 upstream remote;如果你期望有但没有:
    #   git remote add upstream git@gitlab.saibo.club:saibo/framework/sb-framework-admin.git
    #   git fetch upstream
    exit 0
fi

echo "=== Fork 漂移审计 — HEAD vs $UPSTREAM_REF ==="
echo ""

# 过滤:派生项目特有的、不需要 review 的文件
# 用 ** glob 匹配任意层级(``.env.development`` 在 apps/web-antd/ 下,top-level 路径不会命中)。
EXCLUDE_GLOBS=(
    ':(exclude)pnpm-lock.yaml'
    ':(exclude,glob)**/.env.development'
    ':(exclude,glob)**/.env.production'
    ':(exclude)CHANGELOG.md'
    ':(exclude)README.md'
    ':(exclude)CLAUDE.md'
    ':(exclude,glob)**/vite.config.mts'
)

MOD=$(git diff --name-only --diff-filter=M "$UPSTREAM_REF" HEAD -- "${EXCLUDE_GLOBS[@]}" 2>/dev/null || true)
ADD=$(git diff --name-only --diff-filter=A "$UPSTREAM_REF" HEAD -- "${EXCLUDE_GLOBS[@]}" 2>/dev/null || true)
DEL=$(git diff --name-only --diff-filter=D "$UPSTREAM_REF" HEAD -- "${EXCLUDE_GLOBS[@]}" 2>/dev/null || true)

# 行数计算:空字符串视为 0;非空时用 wc -l。
# 之前用 `grep -c '^' || echo 0` 在空输入时 stdout="0" + exitcode=1,
# 经 || echo 0 后输出变成 "0\n0",触发后续 [ ... ] 报 integer expression expected。
count_lines() { [ -z "$1" ] && echo 0 || printf '%s\n' "$1" | wc -l | tr -d ' '; }
MOD_COUNT=$(count_lines "$MOD")
ADD_COUNT=$(count_lines "$ADD")
DEL_COUNT=$(count_lines "$DEL")

echo "📊 概览"
echo "  Modified : $MOD_COUNT  ← ⚠ 回流候选(改了 upstream 文件)"
echo "  Added    : $ADD_COUNT  ← 派生新增(通常业务,review 排除漏沉)"
echo "  Deleted  : $DEL_COUNT  ← ⚠ 派生删除(review 是否上游也该删)"
echo ""

if [ "$MOD_COUNT" -gt 0 ]; then
    echo "⚠️  MODIFIED — 改了 upstream 文件,大概率应该回流:"
    echo "$MOD" | sed 's/^/  /'
    echo ""
fi

if [ "$DEL_COUNT" -gt 0 ]; then
    echo "⚠️  DELETED — 派生项目删了 upstream 文件:"
    echo "$DEL" | sed 's/^/  /'
    echo ""
fi

if [ "$ADD_COUNT" -gt 0 ]; then
    echo "ℹ️  ADDED — 派生项目新增(滚动查看,挑选是否有应该上沉的通用组件):"
    echo "$ADD" | sed 's/^/  /' | head -50
    if [ "$ADD_COUNT" -gt 50 ]; then
        echo "  ... 还有 $((ADD_COUNT - 50)) 个文件(只显示前 50)"
    fi
    echo ""
fi

echo "---"
echo "Review 流程:"
echo "  1. 看 MODIFIED 每个文件的 diff:  git diff $UPSTREAM_REF HEAD -- <path>"
echo "  2. 真通用 fix/feature → 在 upstream 仓库提 MR"
echo "  3. 业务耦合或者派生项目特定 → 留在本地,无需回流"
echo "  4. ADDED 里如果有"看着不像业务"的通用组件/工具,也评估上沉"

# ---------------------------------------------------------------------------
# 基座污染检查 — 业务代码是否被塞回基座
#
# fork-based 模式下派生项目继承 upstream 全部代码。基座只要混进某个项目的业务,
# 每个派生项目都会继承(并请求不相干的接口 → 404)。历史教训见
# docs/基座污染清理提案.md。这里把「三条硬规则」变成可执行检查。
# ---------------------------------------------------------------------------
echo ""
echo "=== 基座污染检查 ==="
POLLUTION=0

# 只匹配**非注释行**的真实引用（v-*/<template> 标签、字段、import）
NON_COMMENT='^[[:space:]]*[^[:space:]/]'

# A. layouts 不得挂载业务组件(业务面板只能由派生项目自己往 #content-extra 里填)
LAYOUT_HITS=$(grep -rnE "$NON_COMMENT" apps/web-antd/src/layouts/ 2>/dev/null \
    | grep -E "TaskQueuePanel|RunningTaskList|TaskBoard" || true)
if [ -n "$LAYOUT_HITS" ]; then
    echo "⚠️  layouts 挂载了业务组件:"
    printf '%s\n' "$LAYOUT_HITS" | sed 's/^/  /'
    POLLUTION=$((POLLUTION + 1))
fi

# B. api/core/index.ts 只允许导出基座模块
API_INDEX=apps/web-antd/src/api/core/index.ts
if [ -f "$API_INDEX" ]; then
    API_HITS=$(grep -vE "^[[:space:]]*(//|/\*|\*)" "$API_INDEX" \
        | grep -oE "from '\./[^']+'" | sed "s|from './||;s|'||" \
        | grep -vxE "admin|menu|setup|upload|user" || true)
    if [ -n "$API_HITS" ]; then
        echo "⚠️  $API_INDEX 导出了非基座模块(应挪到 api/business/):"
        printf '%s\n' "$API_HITS" | sed 's/^/  /'
        POLLUTION=$((POLLUTION + 1))
    fi
fi

# C. bootstrap 不得 import 业务 API
BOOT=apps/web-antd/src/bootstrap.ts
if [ -f "$BOOT" ]; then
    BOOT_HITS=$(grep -nE "$NON_COMMENT" "$BOOT" \
        | grep -E "api/(core/(dramafloow|scheduler|aiProvider|aiProviderAdmin|computeNode|scriptEpisode|assetCategory)|business)" \
        || true)
    if [ -n "$BOOT_HITS" ]; then
        echo "⚠️  bootstrap 依赖了业务 API(基座启动不应依赖业务后端):"
        printf '%s\n' "$BOOT_HITS" | sed 's/^/  /'
        POLLUTION=$((POLLUTION + 1))
    fi
fi

if [ "$POLLUTION" -eq 0 ]; then
    echo "✅ 基座干净(无业务组件挂载 / 无非基座 API 导出 / bootstrap 无业务依赖)"
else
    echo ""
    echo "↳ 基座里不允许出现具体项目业务,详见 README.md「目录边界」。"
fi
