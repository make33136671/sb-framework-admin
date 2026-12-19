<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { DEFAULT_TIME_ZONE_OPTIONS } from '@vben/preferences';
import { useTimezoneStore, useUserStore } from '@vben/stores';

import {
  Button,
  Card,
  Form,
  FormItem,
  Input,
  message,
  Select,
  Spin,
} from 'ant-design-vue';

import { updateProfileApi } from '#/api/core/admin';
import { getUserInfoApi } from '#/api/core/user';
import { applyTimeZone, FALLBACK_TIME_ZONE } from '#/utils/timezone';

const userStore = useUserStore();
const timezoneStore = useTimezoneStore();
const loading = ref(false);
const submitting = ref(false);

const formData = ref({
  username: '',
  roleName: '',
  name: '',
  nickname: '',
  timeZone: FALLBACK_TIME_ZONE,
});

/** 是否手动设置过时区（后端有值）；没设过时选项里显示「跟随浏览器」 */
const userHasTimeZone = ref(false);

/**
 * 时区选项：第一项「跟随浏览器」（值为空串，提交后后端清空 → 前端回退浏览器时区），
 * 其余为固定 IANA 时区列表（含东南亚）。
 */
const timeZoneOptions = computed(() => [
  {
    label: `跟随浏览器（${getBrowserTimeZoneLabel()}）`,
    value: '',
  },
  ...DEFAULT_TIME_ZONE_OPTIONS.map((item) => ({
    label: item.label,
    value: item.timezone,
  })),
]);

function getBrowserTimeZoneLabel(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '未知';
  } catch {
    return '未知';
  }
}

onMounted(async () => {
  loading.value = true;
  try {
    const data = await getUserInfoApi();
    const tz = (data as any).timeZone || '';
    userHasTimeZone.value = !!tz;
    formData.value = {
      username: data.username || '',
      roleName: (data as any).roleName || '',
      // 后端 getinfo 返回的字段是 Name（首字母大写），不是 realName
      name: (data as any).Name ?? data.realName ?? '',
      nickname: (data as any).nickname || '',
      timeZone: tz,
    };
  } finally {
    loading.value = false;
  }
});

async function handleSubmit() {
  submitting.value = true;
  try {
    await updateProfileApi({
      name: formData.value.name,
      nickname: formData.value.nickname,
      // 空串=清空（回退浏览器时区），非空=I 时区 ID
      timeZone: formData.value.timeZone,
    });
    if (userStore.userInfo) {
      userStore.setUserInfo({
        ...userStore.userInfo,
        realName: formData.value.name,
      } as any);
    }
    // 立即把时区应用到全局 store：所有时间组件按新时区重新格式化
    await applyTimeZone(formData.value.timeZone || null);
    timezoneStore.timezone = formData.value.timeZone || '';
    message.success('资料修改成功');
  } catch {
    // sbRequestClient 会自动处理错误消息
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="flex w-full justify-center">
    <Card title="修改资料" class="w-full max-w-md">
      <Spin :spinning="loading">
        <Form layout="vertical" @finish="handleSubmit">
          <FormItem label="用户名">
            <Input :value="formData.username" disabled />
          </FormItem>
          <FormItem label="角色">
            <Input :value="formData.roleName" disabled />
          </FormItem>
          <FormItem label="姓名">
            <Input
              v-model:value="formData.name"
              placeholder="请输入姓名"
              :maxlength="50"
              allow-clear
            />
          </FormItem>
          <FormItem label="昵称">
            <Input
              v-model:value="formData.nickname"
              placeholder="请输入昵称"
              :maxlength="50"
              allow-clear
            />
          </FormItem>
          <FormItem
            label="时区"
            extra="决定系统内所有时间的显示方式（存库一律 UTC，只影响展示）。未设置时自动跟随浏览器时区，最终兜底上海。"
          >
            <Select
              v-model:value="formData.timeZone"
              :options="timeZoneOptions"
              show-search
              option-filter-prop="label"
              placeholder="请选择时区"
            />
          </FormItem>
          <FormItem>
            <Button
              type="primary"
              html-type="submit"
              :loading="submitting"
              block
            >
              保存修改
            </Button>
          </FormItem>
        </Form>
      </Spin>
    </Card>
  </div>
</template>
