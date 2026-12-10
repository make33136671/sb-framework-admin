# 上游（vben 官方）同步对照报告

> 生成时间：2026-12-11上游：<https://github.com/vbenjs/vue-vben-admin.git>（remote 名 `upstream`）本地基线：`main` @ `ee71abcbc`

---

## 一、先看结论

| 项 | 数值 |
| --- | --- |
| 上游 `main` 领先 | **2003 个提交** |
| 本地领先 | 114 个提交 |
| 我们与上游是否有**共同 git 历史** | **没有**（本地是 2026-05-11 全新 init，历史独立） |
| 版本号 | 都是 `5.7.0`，但上游 v5.7.0 之后又走了 **350 个提交** |
| 真正可参考的上游提交（含与我们有交集的） | **299 个**（非 merge） |

> ⚠️ **关键限制**：因为两边历史独立，`git merge upstream/main` 与 `git rebase` 都用不了（会把两套完整仓库当成上万文件冲突）。只能 **cherry-pick 单个提交** 或 **人工对照移植**。

---

## 二、可移植性分级（对 299 个上游提交逐一评估）

评估方法：对每个提交，检查它改动的文件在我们仓库里**是否被改动过**。

| 分级       |    数量 | 含义                                                |
| ---------- | ------: | --------------------------------------------------- |
| **SAFE**   | **174** | 相关文件我们完全没动过 → cherry-pick 冲突风险低     |
| **RISKY**  |      63 | 部分文件我们改过 → 可尝试，需人工解冲突             |
| **SKIP**   |      44 | 关键文件都被我们大改过 → 冲突密集，建议手动参考实现 |
| NO-OVERLAP |      18 | 改的是我们没有的路径（playground 等）               |

**174 个 SAFE 是本次同步的真正可操作空间。**

---

## 三、高价值条目（按与我们项目的相关度排序）

### 3.1 请求层 / 认证 —— 与我们高度相关

我们重写了 `api/request.ts`（裸数据 + ProblemDetails），但 vben 的**底层请求库** `packages/effects/request` 我们没动，所以这些修复可以直接移植：

| 提交 | 内容 | 对我们的价值 |
| --- | --- | --- |
| `53eb0e51a` | 刷新 token 失败时，队列中的请求也一并失败 | ⭐⭐⭐ 我们 401 逻辑依赖刷新队列 |
| `81d550105` | 重放的队列请求标记为 retry | ⭐⭐⭐ 防止刷新死循环 |
| `3b377c178` | 错误时保留 response 元数据 | ⭐⭐⭐ 我们的 `ApiError.problem` 依赖它 |
| `a15f3bcbb` | SSE 消费失败时关闭流 | ⭐⭐ 有 SSE 场景时必要 |
| `bd888fc77` | 拼接 SSE URL 时保留 base path | ⭐⭐ |

### 3.2 布局 / 菜单 / 标签页

| 提交        | 内容                                 | 价值                    |
| ----------- | ------------------------------------ | ----------------------- |
| `ddc2bdd14` | 菜单树之外的页面保留侧边菜单         | ⭐⭐⭐ 我们有很多隐藏页 |
| `533e24646` | 默认子路由 path 为空时二级菜单不渲染 | ⭐⭐⭐ 常见坑           |
| `d27a5b8a0` | 取消固定后二级菜单消失               | ⭐⭐⭐                  |
| `f1c6ff77f` | 标签页按渲染顺序排序                 | ⭐⭐                    |
| `6f0c2cb11` | 修复 key 含百分号的标签关不掉        | ⭐⭐                    |
| `f38b4bd8c` | tabbar 动作按 tab key 匹配           | ⭐⭐                    |
| `3b479fbe8` | 最大化后保留最大化菜单项             | ⭐⭐                    |
| `384ab7000` | 快速导航时不闪烁 loading             | ⭐⭐ 体验               |
| `af3d5f0e6` | 面包屑支持 activePath 层级           | ⭐ 新特性               |

### 3.3 状态管理 / 表单

| 提交 | 内容 | 价值 |
| --- | --- | --- |
| `071929c38` | `resetAllStores` 跳过没有 `$reset` 的 setup store | ⭐⭐⭐ 登出时可能报错 |
| `bf512713d` | label 指向真正的控件（无障碍） | ⭐⭐ |
| `2fdd3591b` | VbenCheckbox 用 modelValue 绑定 | ⭐⭐ |
| `c26a0897f` | 字段名与 `<form>` 原生属性冲突时剥离 | ⭐⭐ 表单踩坑 |
| `62cf6f466` | 嵌套部分更新与重复初始化绑定残留 | ⭐⭐ |

### 3.4 其他值得关注

- `cf52f5be3` 共享 Vue Router 实例（Antd 构建）—— 多实例导致的路由异常
- `e9c8a3081` 修复 shadcn-ui 循环导入（badge/toggle/select）
- `50f4ede30` 样式标签重复导致主题色无法实时更新
- `9c1c38806` `filterTree` 不再修改源树（**我们大量用树操作**）
- `6fafb9f6e` / `151d80f9e` 缓存页面失活时隐藏抽屉/弹窗（keep-alive 场景）

---

## 四、需要谨慎的区域（RISKY / SKIP）

这些地方我们改动很深，直接 cherry-pick 大概率冲突：

| 区域 | 我们的改动 | 风险 |
| --- | --- | --- |
| `apps/web-antd/src/api/**` | 全部重写（裸数据 / ProblemDetails / 统一入口） | **极高** |
| `apps/web-antd/src/views/_core/setup/**` | 安装向导迁移到新契约 | 高 |
| `router/guard.ts` | 安装状态检测改为新契约 | 高 |
| 基座目录边界 | 删除了 dramafloow 业务（89 文件） | 中（多数上游提交不碰业务） |
| `components/Upload` | 上传响应处理改造 | 中 |

上游同期有几个**破坏性重构**，我们若跟进需要单独评估：

- `28757fb9c` **Zod 4 + TanStack Form 迁移**（form-ui 大改）
- `0b863783e` lint 工具链迁移到 oxc
- `099d612a2` 三方库样式包进 cascade layers
- `04fbb7a55` shadcn-vue 升级到 v4

---

## 五、推荐同步策略

### 不建议：整体合并

历史独立 + 我们改造过深 → 冲突不可控，且会覆盖掉 API 重构成果。

### 推荐：分批 cherry-pick + 每批验证

```bash
# 第一批：请求层（风险最低、收益最高）
git checkout -b sync/upstream-request
git cherry-pick 53eb0e51a 81d550105 3b377c178 a15f3bcbb bd888fc77
pnpm typecheck && pnpm build:antd && 回归测试

# 第二批：布局/菜单/标签页
git checkout main && git checkout -b sync/upstream-layout
git cherry-pick ddc2bdd14 533e24646 d27a5b8a0 f1c6ff77f 6f0c2cb11 f38b4bd8c

# 第三批：状态/表单
git checkout main && git checkout -b sync/upstream-store
git cherry-pick 071929c38 bf512713d 2fdd3591b 9c1c38806
```

每批合并后都要：`pnpm typecheck` → `pnpm build:antd` → 部署到 110 测试环境回归。

### 长期建议：建立血缘

若以后想常态化同步，需要一个性的 `--allow-unrelated-histories` 合并来把历史接上。建议在**一个空闲窗口**单独做，并且先打 tag 备份当前 main：

```bash
git tag pre-upstream-baseline -m "建立上游血缘前的基线"
git checkout -b sync/baseline
git merge upstream/v5.7.0 --allow-unrelated-histories
# 处理冲突（预计大量，但只需做一次）
```

---

## 六、完整数据

- SAFE 清单（174 条）：`docs/upstream-report.json` 的 `SAFE` 段
- 重新生成报告：在仓库根执行 `node scripts/analyze-upstream.mjs`（产出 `docs/upstream-report.json`）

> 报告由脚本按「文件是否被本地修改过」自动分级，未经人工逐条审阅；cherry-pick 前请先 `git show <sha>` 看一眼具体改动。
