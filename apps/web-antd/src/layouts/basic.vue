<script lang="ts" setup>
import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';

import { AuthenticationLoginExpiredModal } from '@vben/common-ui';
import { useWatermark } from '@vben/hooks';
import { BasicLayout, LockScreen, UserDropdown } from '@vben/layouts';
import { preferences } from '@vben/preferences';
import { useAccessStore, useUserStore } from '@vben/stores';

import { clearRetryQueue } from '#/api/request';
import { $t } from '#/locales';
import { useAuthStore } from '#/store';
import LoginForm from '#/views/_core/authentication/login.vue';

// ⚠️ 基座布局**不得**挂载任何业务组件。
// 此处曾经挂载过 dramafloow 的 `<TaskQueuePanel />`，导致所有派生项目的每个页面
// 都请求业务接口 `/Task/List` 返回 404（见 docs/基座污染清理提案.md 与
// README.md「目录边界」）。业务若需要"全站常驻"的面板，由派生项目在本文件（自己的副本）
// 通过 `content-extra` slot 自行挂载，基座只提供 slot。

const router = useRouter();
const userStore = useUserStore();
const authStore = useAuthStore();
const accessStore = useAccessStore();
const { destroyWatermark, updateWatermark } = useWatermark();

const menus = computed(() => [
  {
    handler: () => {
      router.push({ name: 'Profile' });
    },
    icon: 'lucide:user',
    text: $t('page.auth.profile'),
  },
]);

const avatar = computed(() => {
  return userStore.userInfo?.avatar ?? preferences.app.defaultAvatar;
});

async function handleLogout() {
  await authStore.logout(false);
}

// 安全网：弹窗被强制关闭时（非正常登录成功路径），清空重试队列让 pending 请求 reject
watch(
  () => accessStore.loginExpired,
  (val) => {
    if (!val) {
      // loginExpired 从 true→false 但没走 authLogin 成功路径（即弹窗被关闭而非登录成功）
      // authLogin 里已经调了 flushRetryQueue，这里只在非 authLogin 触发时清理
      // 用微任务延迟，让 authLogin 的 flushRetryQueue 先执行
      queueMicrotask(() => {
        if (!accessStore.accessToken) {
          clearRetryQueue();
        }
      });
    }
  },
);

watch(
  () => ({
    enable: preferences.app.watermark,
    content: preferences.app.watermarkContent,
  }),
  async ({ enable, content }) => {
    if (enable) {
      await updateWatermark({
        content:
          content ||
          `${userStore.userInfo?.username} - ${userStore.userInfo?.realName}`,
      });
    } else {
      destroyWatermark();
    }
  },
  {
    immediate: true,
  },
);
</script>

<template>
  <BasicLayout
    @clear-preferences-and-logout="handleLogout"
    @logout="handleLogout"
  >
    <template #user-dropdown>
      <UserDropdown
        :avatar="avatar"
        :menus
        :text="userStore.userInfo?.realName"
        :description="userStore.userInfo?.username"
        :tag-text="(userStore.userInfo as any)?.roleName || ''"
        @logout="handleLogout"
        @profile="router.push({ name: 'Profile' })"
      />
    </template>
    <!--
      站内信（通知铃铛）尚未开发：前后端都需要新建，后端目前没有任何
      通知/消息相关接口。开发时在这里挂 #notification 插槽即可
      （header 已预留该插槽位置）。
    -->
    <template #extra>
      <AuthenticationLoginExpiredModal
        v-model:open="accessStore.loginExpired"
        :avatar
      >
        <LoginForm />
      </AuthenticationLoginExpiredModal>
    </template>
    <template #lock-screen>
      <LockScreen :avatar @to-login="handleLogout" />
    </template>
    <!--
      业务"全站常驻面板"的挂载点（基座不挂任何业务组件）。

      框架 `BasicLayout` 的 `content-extra` slot 与主内容并排 → 跨路由**不重建**，
      派生项目若需要常驻侧栏（任务队列 / 通知中心 等），在本模板里自行填内容：

        <template #content-extra>
          <MyQueuePanel />
        </template>

      ⚠️ 显式 import 组件，不要只写标签 —— 否则会被编译成
      `resolveComponent('MyQueuePanel')` 的字符串查找，运行时静默不渲染。
    -->
  </BasicLayout>
</template>
