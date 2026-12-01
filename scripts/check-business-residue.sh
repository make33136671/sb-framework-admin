#!/usr/bin/env bash
# 基座业务代码清除 — 派生项目一键体检
#
# 背景：sb-framework-admin 曾是"从基座派生"的项目（dramafloow），基座被塞进了
# 大量 dramafloow 业务代码（2026-09-28 ~ 2026-10-xx）。2026-12-01 基座已彻底清除。
# 凡是在那段时间从基座派生的项目，都继承了一份不属于自己的业务代码。
#
# 本脚本只读、不修改任何文件。输出三部分：
#   1. 基座耦合：layouts / api/core/index.ts / bootstrap.ts 是否仍指向业务
#   2. 残留业务文件：磁盘上有哪些继承来的业务目录 / 文件
#   3. 真正在用：这些残留代码有没有被项目自己的代码引用
#      → "没人引用" = 可以直接删；"被引用" = 先按迁移文档接住再删
#
# 用法：
#   ./scripts/check-business-residue.sh
#   ./scripts/check-business-residue.sh --upstream upstream/main   # 顺便比对基座，列出本项目是否有篡改底层代码

set -uo pipefail
cd "$(dirname "$0")/.."

SRC=apps/web-antd/src
[ -d "$SRC" ] || { echo "✗ 未找到 $SRC，请在派生项目的 admin 仓库根目录运行"; exit 2; }

UPSTREAM_REF=""
if [ "${1:-}" = "--upstream" ] && [ -n "${2:-}" ]; then
    UPSTREAM_REF="$2"
fi

# 继承自基座的业务路径（相对 apps/web-antd/src）
BIZ_DIRS=(
    views/drama views/asset views/product views/review views/script
    views/dashboard/dramafloow
    components/CharacterViewMatrix components/CandidateGallery
    components/RunningTaskList components/AssetCategoryView
    components/AssetVersionDrawer components/EpisodePlayer
    components/GenerateTaskModal components/AiProviderSelect
    components/ProviderModelCapabilities components/RewriteOptionsPanel
    components/TaskQueuePanel components/ResourceDetailModal
    components/SchedulerStatusPanel components/PeakOffPeakBadge
    components/StageRow components/TaskDrawer
)
BIZ_FILES=(
    api/core/dramafloow.ts api/core/scheduler.ts api/core/aiProvider.ts
    api/core/aiProviderAdmin.ts api/core/computeNode.ts api/core/scriptEpisode.ts
    api/core/assetCategory.ts
    composables/useTaskStream.ts composables/useAiProviders.ts
    composables/rewriteOptions.ts composables/useEnumText.ts
    utils/wallTime.ts utils/media.ts styles/dramafloow.css
    locales/langs/zh-CN/dramafloow.json locales/langs/en-US/dramafloow.json
)

EXIST_DIRS=(); EXIST_FILES=()
for p in "${BIZ_DIRS[@]}";   do [ -e "$SRC/$p" ] && EXIST_DIRS+=("$p");  done
for p in "${BIZ_FILES[@]}";  do [ -e "$SRC/$p" ] && EXIST_FILES+=("$p"); done

echo "=============================================================="
echo " 基座业务残留体检 — $(basename "$(pwd)")"
echo " 基准：sb-framework-admin @ 2026-12-01 清除后（无任何业务代码）"
echo "=============================================================="
echo ""

TOTAL=$(( ${#EXIST_DIRS[@]} + ${#EXIST_FILES[@]} ))
if [ "$TOTAL" -eq 0 ]; then
    echo "【1】残留业务文件：✅ 无（本项目已是干净派生）"
    echo ""
    echo "【2】基座耦合："
    COUPLED=0
    grep -qE "^[[:space:]]*[^[:space:]/].*TaskQueuePanel" $SRC/layouts/basic.vue 2>/dev/null && { echo "  ⚠ layouts/basic.vue 仍挂载 TaskQueuePanel"; COUPLED=1; }
    if [ -f $SRC/api/core/index.ts ]; then
        BAD=$(grep -vE "^[[:space:]]*(//|/\*|\*)" $SRC/api/core/index.ts | grep -oE "from '\./[^']+'" | sed "s|from './||;s|'||" | grep -vxE "admin|menu|setup|upload|user" || true)
        [ -n "$BAD" ] && { echo "  ⚠ api/core/index.ts 导出了非基座模块:"; printf '     %s\n' $BAD; COUPLED=1; }
    fi
    [ "$COUPLED" -eq 0 ] && echo "  ✅ 无业务耦合"
    echo ""
    echo "结论：无需处理。"
    exit 0
fi

FILES_IN_TREE=$(git ls-files "$SRC" 2>/dev/null | wc -l | tr -d ' ')
echo "【1】残留业务文件：共 ${TOTAL} 个路径（目录 ${#EXIST_DIRS[@]} / 单文件 ${#EXIST_FILES[@]}）"
for p in "${EXIST_DIRS[@]}"; do
    n=$(find "$SRC/$p" -type f 2>/dev/null | wc -l | tr -d ' ')
    echo "    [目录] $p  ($n 文件)"
done
for p in "${EXIST_FILES[@]}"; do echo "    [文件] $p"; done
echo ""

# ---------------------------------------------------------------------------
# 2. 真正在用吗？：排除这些路径自身后，还有没有代码引用它们
# ---------------------------------------------------------------------------
# 被引用的目标：api/core/<biz>、api/business 聚合、composables/<biz>、utils/<biz>、components/<Biz>
REF_PATTERN='#/(api/(core/(dramafloow|scheduler|aiProvider|aiProviderAdmin|computeNode|scriptEpisode|assetCategory)|business)|composables/(useTaskStream|useAiProviders|rewriteOptions|useEnumText)|utils/(wallTime|media)|styles/dramafloow\.css|components/(CharacterViewMatrix|CandidateGallery|RunningTaskList|AssetCategoryView|AssetVersionDrawer|EpisodePlayer|GenerateTaskModal|AiProviderSelect|ProviderModelCapabilities|RewriteOptionsPanel|TaskQueuePanel|ResourceDetailModal|SchedulerStatusPanel|PeakOffPeakBadge|StageRow|TaskDrawer))'

# 排除"残留业务路径自身"内的文件：它们互相引用不算外部依赖（否则永远判不出"零引用"）
CAND=$(grep -rlnE "$REF_PATTERN" --include=*.ts --include=*.vue --include=*.json $SRC 2>/dev/null || true)
REFS=$(printf '%s\n' "$CAND" | sed '/^$/d' | while read -r f; do
    rel=${f#"$SRC"/}
    skip=0
    for p in "${EXIST_DIRS[@]}";  do case "$rel" in "$p"|"$p"/*) skip=1; break;; esac; done
    for p in "${EXIST_FILES[@]}"; do [ "$rel" = "$p" ] && { skip=1; break; }; done
    [ "$skip" -eq 0 ] && echo "$f"
done)

echo "【2】这些残留代码还有谁在用（排除残留自身后的引用方）"
if [ -z "$REFS" ]; then
    echo "    ✅ 没有任何项目自己的代码引用它们 —— 可以整体删除，零风险"
    VERDICT=DELETE
else
    echo "$REFS" | sed "s|^$SRC/|    ← |"
    echo ""
    echo "    ⚠ 有 $(echo "$REFS" | wc -l | tr -d ' ') 个文件仍依赖这些业务代码"
    VERDICT=KEEP
fi
echo ""

# ---------------------------------------------------------------------------
# 3. 基座耦合三处
# ---------------------------------------------------------------------------
echo "【3】基座耦合（这三处会把业务接口带上每一页 / 每次启动）"
COUPLED=0
if grep -qE "^[[:space:]]*[^[:space:]/].*TaskQueuePanel" $SRC/layouts/basic.vue 2>/dev/null; then
    echo "    ⚠ layouts/basic.vue：仍全局挂载 TaskQueuePanel（每个页面都会请求业务接口）"
    COUPLED=1
fi
if [ -f $SRC/api/core/index.ts ]; then
    BAD=$(grep -vE "^[[:space:]]*(//|/\*|\*)" $SRC/api/core/index.ts | grep -oE "from '\./[^']+'" | sed "s|from './||;s|'||" | grep -vxE "admin|menu|setup|upload|user" || true)
    if [ -n "$BAD" ]; then
        echo "    ⚠ api/core/index.ts：仍在通配导出业务模块 → $(echo $BAD | tr '\n' ' ')"
        COUPLED=1
    fi
fi
if [ -f $SRC/bootstrap.ts ] && grep -qE "^[[:space:]]*[^[:space:]/].*api/core/(dramafloow|scheduler|aiProvider)" $SRC/bootstrap.ts; then
    echo "    ⚠ bootstrap.ts：启动即 import 业务 API"
    COUPLED=1
fi
[ "$COUPLED" -eq 0 ] && echo "    ✅ 无业务耦合"
echo ""

# ---------------------------------------------------------------------------
# 4. 可选：与基座比对，看本项目改了哪些基座文件（fork 漂移）
# ---------------------------------------------------------------------------
if [ -n "$UPSTREAM_REF" ]; then
    echo "【4】与基座比对（$UPSTREAM_REF）"
    if git rev-parse --verify -q "$UPSTREAM_REF" >/dev/null; then
        MOD=$(git diff --name-only --diff-filter=M "$UPSTREAM_REF" HEAD -- $SRC 2>/dev/null | wc -l | tr -d ' ')
        ADD=$(git diff --name-only --diff-filter=A "$UPSTREAM_REF" HEAD -- $SRC 2>/dev/null | wc -l | tr -d ' ')
        DEL=$(git diff --name-only --diff-filter=D "$UPSTREAM_REF" HEAD -- $SRC 2>/dev/null | wc -l | tr -d ' ')
        echo "    改了基座文件 $MOD 个（⚠ 合回基座时可能冲突） / 新增 $ADD / 删除 $DEL"
        echo "    详见 ./scripts/check-fork-drift.sh $UPSTREAM_REF"
    else
        echo "    （找不到 $UPSTREAM_REF，跳过）"
    fi
    echo ""
fi

echo "--------------------------------------------------------------"
echo "结论"
echo "--------------------------------------------------------------"
if [ "$VERDICT" = DELETE ]; then
    echo "  这 ${TOTAL} 个业务路径是「纯继承、零引用」的包袱："
    echo ""
    echo "    git rm -r --cached -q \\"
    for p in "${EXIST_DIRS[@]}";  do echo "      $SRC/$p \\"; done
    for p in "${EXIST_FILES[@]}"; do echo "      $SRC/$p \\"; done
    echo "    && rm -rf <上面这些路径>"
    echo ""
    echo "  ⚠ 但如果本项目的功能（页面/接口/组件）就写在这些目录里，那是**你项目的代码**，"
    echo "    不要删 —— 先 git mv 到自己的目录（如 src/views/<your-app>/、src/api/business/），"
    echo "    再删。删除前请先确认页面功能在别处有实现。"
else
    echo "  你这 ${TOTAL} 个业务路径**仍被项目代码引用**，说明功能还没搬走。请按顺序做："
    echo "    1. 先按迁移文档把业务依赖"接住"（api/business/ 聚合、时区同步、业务 css、"
    echo "       layouts 里的常驻面板 import）——见"
    echo "       sb-framework-admin/docs/基座业务代码清除-执行结果与迁移指南.md §4.2"
    echo "    2. 再用 git mv 把 src/views/drama 等改成你自己的语义目录（如 views/<your-app>/）"
    echo "    3. 最后按上面的【3】逐条切断基座耦合，再删掉不再引用的残留"
fi
echo ""
echo "参考：README.md「目录边界」· docs/基座业务代码清除-执行结果与迁移指南.md"
