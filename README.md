# SB Framework Admin

> 赛博科技自研前端基座 — 基于 Vue 3 + Vben Admin，给所有派生应用（PM / ERP / CRM ...）作为前端起点。

## 这是什么

`sb-framework-admin` 是 [Vben Admin](https://github.com/vbenjs/vue-vben-admin) 的赛博科技 fork，添加了基座层定制：

- 接 `sb-framework`（后端基座 NuGet）提供的 Admin / Menu / License / etc. API
- 基础页面（登录 / 用户 / 角色 / 菜单 / 系统设置 / 后台任务 / 授权管理 / etc.）
- 通用组件（TimeTag / AmountDisplay / Upload / TimezoneDisplay / etc.）

## 派生应用怎么用

**fork-based 模式**（派生应用基于本仓库二次开发）：

```bash
# 派生应用初始建仓时
git clone git@gitlab.saibo.club:saibo/framework/sb-framework-admin.git sb-apps-<app>-admin
cd sb-apps-<app>-admin
git remote rename origin upstream
git remote add origin git@gitlab.saibo.club:saibo/apps/sb-apps-<app>-admin.git
git push -u origin main

# 后续保持跟上游同步
git fetch upstream
git merge upstream/main
```

具体合并规则见 [docs/AI_Fork_Guide.md](./docs/AI_Fork_Guide.md)。

## 目录边界（**派生前必读**）

基座**只放通用能力，不承载任何具体项目的业务代码**。历史上基座曾混入 dramafloow 的业务代码，导致每个派生项目都请求 `/Task/List` 返回 404、业务 API 打进主包、每次 `git merge upstream/main` 都要反复打同样的补丁 —— 详见 [docs/基座污染清理提案.md](./docs/基座污染清理提案.md)。

### ✅ 属于基座（保留）

| 路径 | 内容 |
| --- | --- |
| `src/api/core/` | `admin` `menu` `setup` `upload` `user`（`index.ts` 只导出这 5 个） |
| `src/views/` | `_core` `admin` `menu` `access-token` `system-setting` `app-settings` `background-task` `database` `log-viewer` `login-log` `license-manage` `member` `real-name` `email` `cache` `sql` `backup-receive` `brand` `deploy` `ops-tools` `demos` `dashboard`（登录趋势等通用统计） |
| `src/components/` | `AmountDisplay` `AppVersion` `DocPreview` `JsonEditor` `JsonFieldEditor` `Permission` `PhaseStepper` `RestartWaiter` `TaskRouteBadge` `TimeProgress` `TimeTag` `TimezoneDisplay` `Upload` |
| `src/composables/` `src/utils/` | `usePermission` `permission` |

### ❌ 不属于基座（派生项目自己写）

- 业务页面 → `src/views/<业务>/`
- 业务接口 → `src/api/business/*.ts`（**不要**往 `api/core/index.ts` 加通配导出，基座不提供 `api/business`）
- 业务组件 → `src/components/<业务组件>/`
- 业务枚举文案 / 时区口径 / 媒体 URL 等工具 → `src/composables` `src/utils` 里自建

### 三条硬规则

1. **`layouts/basic.vue` 不得挂载任何业务组件。** 基座只提供 `#content-extra` slot；业务要"全站常驻面板"就在派生项目里自己往该 slot 里填。
2. **`api/core/index.ts` 不得出现业务模块的 `export *`。** 通配导出会绕过 tree-shaking，把整个业务 API 打进每个派生项目的主包。
3. **`bootstrap.ts` 不得静态/动态 import 业务 API。** 基座启动不允许依赖任何业务后端接口。

### 派生项目需要业务代码怎么办

基座不再保留任何业务参考实现。派生前若需要"从 dramafloow 摘业务代码"，直接从 **dramafloow-admin 仓库**（`saibo/apps/dramafloow/dramafloow-admin`）复制，该仓库是完整参考实现；基座只保持干净。

### 已经派生出去的项目怎么办

基座清理后，老派生项目会继承一份"不属于自己"的业务代码。发给派生项目的通告与自检：

- 📣 [docs/【通告】基座业务代码已清除-派生项目请自建业务功能.md](./docs/【通告】基座业务代码已清除-派生项目请自建业务功能.md) — **可整篇转发**
- 🔍 `./scripts/check-business-residue.sh` — 派生项目一键体检（只读）：残留业务路径、是否还被自己代码引用、三处基座耦合，结论直接给出"可删"或"要迁移"。

## 本地开发

```bash
git clone git@gitlab.saibo.club:saibo/framework/sb-framework-admin.git
cd sb-framework-admin
pnpm install
pnpm dev:antd          # 启动 Ant Design Vue 版本（默认端口 5173）
pnpm build:antd        # 生产构建
```

## 贡献

详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

强制规范：

- 颜色不硬编码 — 用 antd v5 cssVar token（兼容暗黑模式）
- 操作入口用实体按钮，不用文字链
- 命名 kebab-case（views 目录） / PascalCase（组件）
- 不写硬编码品牌文案，走 `__APP_INFO__` 配置
- commit message 中文 + Conventional Commits

完整命名规范见 [sb-framework/docs/naming-conventions.md](https://gitlab.saibo.club/saibo/framework/sb-framework/-/blob/main/docs/naming-conventions.md)。

## 文档

- [AI_Conventions.md](./AI_Conventions.md) — 前端编码约定（toast / UI / 颜色 / 时间 / 等）
- [docs/](./docs/) — Vben 原始文档
- [README.vben.md](./README.vben.md) — Vben Admin 原 README（保留供参考）

## License

继承 Vben Admin 原 [LICENSE](./LICENSE)（MIT）+ 赛博科技定制部分专有。
