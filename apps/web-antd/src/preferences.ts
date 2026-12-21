import { defineOverridesPreferences } from '@vben/preferences';

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * !!! 更改配置后请清空缓存，否则可能不生效
 */
export const overridesPreferences = defineOverridesPreferences({
  // overrides
  app: {
    name: import.meta.env.VITE_APP_TITLE,
    accessMode: 'mixed', // 菜单权限模式 前端模式 'frontend' | 后端模式 'backend' | 混合模式 'mixed'
    defaultHomePath: '/profile', // 默认首页路径，避免根路由递归
    defaultAvatar: '/storage/images/logo.png',
    // 401 弹窗登录由 request.ts 按 isAccessChecked 决定（不看这里，见该文件 handle401 注释：
    // preferences 持久化后缓存优先于代码，老用户缓存里的旧值会盖掉这里的配置）
    loginExpiredMode: 'modal',
  },
  copyright: {
    companyName: import.meta.env.VITE_APP_TITLE,
    companySiteLink: '',
    date: '2025',
  },
  logo: {
    source: '/storage/images/logo.png',
  },
});
