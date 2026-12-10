<script setup lang="ts">
import { inject } from 'vue';

import { useScrollLock } from '@vben-core/composables';
import { cn } from '@vben-core/shared/utils';

const props = withDefaults(
  defineProps<{
    class?: any;
    overlayBlur?: number;
    position?: 'absolute' | 'fixed';
    zIndex?: number;
  }>(),
  {
    position: 'fixed',
  },
);

useScrollLock();
// 供弹窗交互层（modal.vue / drawer.vue）在 pointer-down 时判断本次点击
// 是否落在自己的可关闭遮罩上；值取自各弹窗实例注入的 DISMISSABLE_MODAL_ID。
const dismissableModalId = inject('DISMISSABLE_MODAL_ID', undefined);
</script>

<template>
  <div
    :data-dismissable-modal="dismissableModalId"
    :style="{
      ...(zIndex ? { zIndex } : {}),
      position,
      backdropFilter:
        overlayBlur && overlayBlur > 0 ? `blur(${overlayBlur}px)` : 'none',
    }"
    :class="
      cn(
        'z-popup bg-overlay inset-0 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed',
        props.class,
      )
    "
  ></div>
</template>
