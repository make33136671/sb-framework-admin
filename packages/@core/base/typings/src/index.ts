import type { VbenRouteMeta } from './vue-router';

// 模块增强随本 barrel 的导入生效：使用方经 @vben/types 的 re-export 或
// 直接依赖本包即获得 RouteMeta 增强；未导入本包的独立程序不激活。
declare module 'vue-router' {
  // 类型合并必须在 declare module 内用 interface 声明，type 别名不参与合并，
  // 故不能按 no-empty-object-type 的建议改写；空体是因为成员全部来自
  // VbenRouteMeta（见 vue-router.d.ts：直接 extends 同名接口会在 tsdown
  // 打包 dist 时退化成自引用声明，触发 TS2310）。
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface RouteMeta extends VbenRouteMeta {}
}

export type * from './app';
export type * from './basic';
export type * from './helper';
export type * from './languages';
export type * from './menu-record';
export type * from './tabs';
export type * from './vue-router';
