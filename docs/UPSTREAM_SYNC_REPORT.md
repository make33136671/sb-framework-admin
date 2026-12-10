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

- ~~`0b863783e` lint 工具链迁移到 oxc~~ — **已完成，见 4.1**
- ~~`099d612a2` 三方库样式包进 cascade layers~~ — **已完成，见 4.2**
- ~~`04fbb7a55` shadcn-vue 升级到 v4~~ — **已完成，见 4.2**
- ~~`28757fb9c` Zod 4 + TanStack Form 迁移~~ — **已完成，见 4.2**

### 4.1 已完成：`0b863783e` lint 工具链迁移（2026-12-11）

已整体移植并合入 `main`（merge commit `8a9868839`），分 9 个提交落地。

**做法**：上游该提交 182 个文件里，90% 是被新规则逼出来的源码修正。逐文件比对本地内容与上游 pre-image（`0b863783e^`），分成两类处理：

| 类别                      | 数量 | 处理                           |
| ------------------------- | ---- | ------------------------------ |
| 本地与 pre-image 完全一致 | 26   | 直接取上游改后版本             |
| 本地有改动                | 14   | 单个文件打补丁，冲突处人工取舍 |
| 上游没碰但被新规则扫出    | 31   | 本地逐条修                     |

**三个关键决策**：

1. **工具链精确钉版本，不留 `^`**。上游写的是 `^1.90.0`，实测装到 1.97 会多出 `no-unsafe-class-instance-assignment`，把 `shallowReactive({}) as Xxx`（Vue 弹窗/表格/SSE 的惯用写法）全判成 error。钉死 1.90.0 / 0.75.0 / 7.0.2005 后这些误报全部消失。上游注释也明确说三者存在规则集兼容矩阵。
2. **`apps/web-antd/tsconfig.json` 去掉 `baseUrl`/`ignoreDeprecations`**。TS 6 已移除 `baseUrl`，tsgolint 会直接判 `Invalid tsconfig` 并跳过整个应用的检查——这就是 web-antd 之前一直没被类型感知规则扫到的原因，去掉后才暴露出 12 处问题。
3. **`apps/backend-mock/tsconfig.json` 改回 `extends @vben/tsconfig/node.json`**。原配置 extends nitro 构建产物 `.nitro/types/tsconfig.json`，未跑 build 时文件不存在，同样触发 `Invalid tsconfig`。

**顺带清理**：删除 `playground/src/store/auth.ts` 残留（该目录只剩这一个文件，缺 tsconfig/package.json，不参与构建）；移除未使用的 catalog 条目 `@typescript-eslint/eslint-plugin`、`eslint-plugin-unicorn`；清理 6 处指向已迁走规则的过期 `eslint-disable`。

**验证**：oxlint 0 error（1183 文件 / 373 规则）、oxfmt 全通过（1838 文件）、eslint 0 error 0 warning、typecheck 30/30、vitest 788/788、`build:antd` 通过、部署到 110 实测 20 个页面零运行时错误。

**遗留（与本次无关）**：数据库菜单表里有一条 id=32 的孤儿记录（`/access-token/audit.vue`），仓库中从未有过该文件，控制台会报 `route component is invalid`。属造数据残留，删掉该菜单记录即可。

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

### 4.2 已完成：另外三个破坏性重构（2026-12-11）

四者中风险最低的 `0b863783e` 先落地后，其余三个依次跟进，全部合入 `main`。

#### `099d612a2` 三方库样式包进 cascade layers

13 个文件，只新增了 `internal/vite-config/src/plugins/css-layer.ts`（含测试）并改了层序声明。

- 新增 `viteCssLayerPlugin`：把 node_modules 里指定包的 css/scss 包进 `@layer`。vxe-table/vxe-pc-ui → `vxe`，tippy.js/vue-json-pretty → `lib`。这样 Tailwind 工具类和自有组件样式终于能覆盖三方样式。
- 层序声明做两处兜底：HTML 入口先注入（防 dev 期依赖先注册层名），CSS 产物再在 `generateBundle` 补一遍（rolldown-vite 的 css 合并会拆层，压缩也会丢声明）。
- `theme.css` 顶部声明完整层序，`properties` 必须首位——它是 Tailwind 给不支持 `@property` 的旧浏览器准备的 `--tw-*` 回退层，排后面会反过来覆盖工具类写入的变量。
- web-antd 的 `InputNumber` 加内联宽度：ant-design-vue 是运行时 CSS-in-JS，包不住层，工具类覆盖不可靠。长期解是迁 antdv-next。

#### `04fbb7a55` shadcn-vue 升级到 v4

239 个文件，其中 160 个在 `src/ui/`——那是 shadcn 的**生成目录**，本地零定制，整体取上游版本最准确。

上游带来的：`data-slot` 属性体系、更完整的动画类、新增 descriptions 与 table-action 两组组件、Pagination/Card 结构重写。

**但有 6 处本地加固被上游 v4 覆盖掉了，已逐一回植**（这也是本次工作量主要来源）：

| 位置 | 上游 v4 的行为 | 回植后的本地行为 |
| --- | --- | --- |
| `table-action/action-item` | popConfirm 硬编码英文 `Are you sure?`/`Cancel`/`OK` | 走 `useSimpleLocale` 的 `common.confirm-title` 等 key |
| 同上 | 触发与确认按钮带 `p-2` | 恢复 `py-0`（#8461：垂直内边距撑破 small 表格 40px 行高） |
| `action-dropdown-item` | `$t('confirmTitle')` 取不到值 | 补全 `common.` 前缀（standaloneMessages 是扁平结构） |
| `dialog/DialogOverlay` | 换成 reka-ui 原生组件 | 自绘 div，保留 `data-dismissable-modal`/position/zIndex/overlayBlur |
| `dialog/DialogContent` | 丢掉 `inactive` 与动画兜底 | 补回 #8403 缓存页失活移除遮罩 + `useDialogStateEvents` 兜底触发 closed |
| `alert-dialog/*` | 同上，且删除 `AlertDialogOverlay.vue` | 一并恢复 |
| `ui/form/*` | 改用 vee-validate 的 `FieldContextKey` | 保留本地纯 inject 实现（不匹配 form-ui 的 FormApi，否则 53 个表单测试全挂） |
| `pin-input` | 去掉 RTL 支持 | 保留 `useDocumentDirection` + 逻辑属性 `me-2` |

依赖上 reka-ui 2.9.7 → ^2.9.8，并补回 vee-validate catalog 条目。

#### `28757fb9c` form-ui 迁移 Zod 4 + TanStack Form

**这一项在 2026-12-10 的「基础设施对齐」（`de8c549af`）里已经完成**，无需重复移植。核对结果：

- `form-ui/package.json` 已是 `@tanstack/vue-form` + `zod` + `zod-defaults`，**无 vee-validate 残留**。
- 该 commit 新增的 5 个文件（`form-runtime.ts` / `form-runtime-field.ts` / `form-value-transform.ts` / `rule-registry.ts` / `deprecation.ts`）本地全部存在且已被引用。
- 其中 3 个与上游有差异，差异都是**我们迁移后做的修复**（如「任何非空拒绝值一律 String() 化，否则 `reject({code:42})` 会被当成校验通过并放行提交」），应保留本地版。
- 该 commit 改 `shadcn/ui/form/*` 的方向，恰好就是本次从 v4 回退到的纯 inject 实现——两项工作结论一致，互相印证。

**三项的最终验证**：oxlint 0 error、oxfmt 全通过、eslint 0 error 0 warning、typecheck 30/30、vitest 817/817、`build:antd` 通过、110 实测 20 个页面 + 抽屉表单交互（打开/Escape 关闭/字段渲染）全部正常。

### 4.3 全量复核：剩余未合入项（2026-12-11）

四个破坏性重构落地后重新跑了一次 `analyze-upstream.mjs`，分级从最初的 SAFE 174 / RISKY 63 / SKIP 44 变为 **SAFE 41 / RISKY 45 / SKIP 206 / NO-OVERLAP 7**（SKIP 变多是因为本轮大改了 shadcn、form-ui、locales，这些路径下所有上游提交都算「有冲突风险」）。

**注意：SKIP 不等于没做。** 分级只看「文件是否被本地改过」，不看内容。对与我们业务包相关的 71 个提交做了**内容级比对**（提取每个提交新增的实质代码行，检查是否已存在于当前文件）：

| 结论   | 数量   | 说明                                                  |
| ------ | ------ | ----------------------------------------------------- |
| 已合入 | **64** | 代码行命中率 ≥70%，包括报告判为 SKIP 的全部核心包修复 |
| 未合入 | **6**  | 逐个评估见下                                          |

已合入的例子（报告原先判 SKIP，实际早就在）：`6f0c2cb11` 带百分号的标签页无法关闭、`f1c6ff77f` 标签页按渲染顺序排序、`151d80f9e`/`6fafb9f6e` 缓存页失活时隐藏弹窗抽屉、`53eb0e51a` token 刷新失败时让排队请求失败、`9c1c38806` filterTree 不再改动源树、`0f0653da7` 按 URL 下载图片的文件名。

**6 个未合入的评估结果**：

| 提交 | 内容 | 结论 |
| --- | --- | --- |
| `f00a88129` | access 重定向重构，主体是 playground 路由模块 | **不适用**（playground 已删除） |
| `f16c780c2` | web-naive 演示页 modal 类型 | **不适用**（演示页，非业务） |
| `390efe9f6` | `appCopyrightPreferences` 补全版权字段 | **不适用**（我们用 `@core/preferences/config.ts` 直配版权，不走该封装） |
| `53b152929` | locales 运行时动态语言列表 | **已被本地方案覆盖**（`SupportedLanguages` 模块增强 + `setSupportLanguages`） |
| `8a3f5ffb5` | vxe-table 语言映射字面量键约束 | **已被本地方案覆盖**（`vxeLocaleAdapter` 适配器，代码结构不同） |
| `58f06c792` | user-dropdown 语言切换回调类型断言 | **已被本地方案覆盖**（同上） |

**结论：上游对我们业务有实际影响的功能/修复，已全部合入。** 剩余未做的是纯上游应用的改动（playground / 演示页 / 其他 UI 框架应用）与偏好设置类新功能（顶栏按钮位置、偏好小部件拖拽、ICP 备案号等），是否引入由产品需求决定，不是同步遗留。
