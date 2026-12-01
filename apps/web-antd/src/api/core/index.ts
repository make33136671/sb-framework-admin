// 基座 API 出口 —— **只允许**导出基座能力（admin / menu / setup / upload / user）。
//
// ⚠️ 这里曾经无条件 `export *` 了 dramafloow 的 7 个业务模块
//    （dramafloow / scheduler / aiProvider / aiProviderAdmin / computeNode /
//      scriptEpisode / assetCategory），导致业务 API 被打进每个派生项目的主包，
//    并且开启 tree-shaking 也无法排除（通配导出 + 副作用模块）。
//    见 docs/基座污染清理提案.md 与 README.md「目录边界」。
//
// 派生项目要加业务接口：新建 `src/api/business/*.ts`，从那里 import（或自己建
// `src/api/business/index.ts` 做聚合），**不要**往本文件加通配导出。
export * from './admin';
export * from './menu';
export * from './setup';
export * from './upload';
export * from './user';
