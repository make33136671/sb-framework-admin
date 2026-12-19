<script setup lang="ts">
import { computed, ref, unref } from 'vue';

import { createIconifyIcon } from '@vben/icons';
import { $t } from '@vben/locales';
import { useTimezoneStore } from '@vben/stores';

import { useVbenModal } from '@vben-core/popup-ui';
import {
  RadioGroup,
  RadioGroupItem,
  VbenIconButton,
} from '@vben-core/shadcn-ui';

withDefaults(defineProps<{ showButton?: boolean }>(), { showButton: true });

const TimezoneIcon = createIconifyIcon('fluent-mdl2:world-clock');

const timezoneStore = useTimezoneStore();

const timezoneRef = ref<string | undefined>();

// 当前生效的时区（store 初始化时已按 用户设置 > 浏览器 > 兜底 解析），
// 用于在右上角按钮上直接展示，让用户不用点开就知道现在是哪个时区。
const currentTimezone = computed(() => unref(timezoneStore.timezone) || '');

const timezoneOptionsRef = ref<
  {
    label: string;
    value: string;
  }[]
>([]);

const [Modal, modalApi] = useVbenModal({
  fullscreenButton: false,
  onConfirm: async () => {
    try {
      modalApi.setState({ confirmLoading: true });
      const timezone = unref(timezoneRef);
      if (timezone) {
        await timezoneStore.setTimezone(timezone);
      }
      modalApi.close();
    } finally {
      modalApi.setState({ confirmLoading: false });
    }
  },
  async onOpenChange(isOpen) {
    if (isOpen) {
      timezoneRef.value = unref(timezoneStore.timezone);
      timezoneOptionsRef.value = await timezoneStore.getTimezoneOptions();
    }
  },
});

function open() {
  modalApi.open();
}

defineExpose({ open });
</script>

<template>
  <div>
    <div v-if="showButton" class="timezone-trigger">
      <VbenIconButton
        :tooltip="$t('ui.widgets.timezone.setTimezone')"
        class="hover:animate-[shrink_0.3s_ease-in-out]"
        @click="open"
      >
        <TimezoneIcon class="size-4 text-foreground" />
      </VbenIconButton>
      <span class="timezone-label" @click="open">{{ currentTimezone }}</span>
    </div>
    <Modal :title="$t('ui.widgets.timezone.setTimezone')">
      <div class="timezone-container">
        <RadioGroup v-model="timezoneRef" class="flex flex-col gap-2">
          <div
            class="flex cursor-pointer items-center gap-2"
            v-for="item in timezoneOptionsRef"
            :key="`container${item.value}`"
          >
            <RadioGroupItem :id="item.value" :value="item.value" />
            <label :for="item.value" class="cursor-pointer">{{
              item.label
            }}</label>
          </div>
        </RadioGroup>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.timezone-container {
  @apply pl-5;
}

.timezone-trigger {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.timezone-label {
  font-size: 12px;
  line-height: 1;
  color: hsl(var(--foreground));
  white-space: nowrap;
}
</style>
