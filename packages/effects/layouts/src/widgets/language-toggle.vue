<script setup lang="ts">
import type { LanguageOption } from '@vben/constants';

import { computed, onUnmounted, ref } from 'vue';

import { onSupportLanguagesChange } from '@vben/constants';
import { Languages } from '@vben/icons';
import { preferences } from '@vben/preferences';

import { VbenDropdownRadioMenu, VbenIconButton } from '@vben-core/shadcn-ui';

import { changeAppLocale } from './change-app-locale';

defineOptions({
  name: 'LanguageToggle',
});

const languageList = ref<LanguageOption[]>([]);
const unsubscribe = onSupportLanguagesChange((langs) => {
  languageList.value = [...langs];
});
onUnmounted(unsubscribe);

// 当前语言（preferences.app.locale）在语言列表里对应的显示名，
// 用于在右上角按钮上直接展示，让用户不用点开就知道现在是哪个语言。
const currentLanguageLabel = computed(() => {
  const current = preferences.app.locale;
  return languageList.value.find((l) => l.value === current)?.label ?? current;
});
</script>

<template>
  <div>
    <VbenDropdownRadioMenu
      :menus="languageList"
      :model-value="preferences.app.locale"
      @reselect="changeAppLocale($event)"
      @update:model-value="changeAppLocale($event)"
    >
      <div class="language-trigger">
        <VbenIconButton class="hover:animate-[shrink_0.3s_ease-in-out]">
          <Languages class="size-4 text-foreground" />
        </VbenIconButton>
        <span class="language-label">{{ currentLanguageLabel }}</span>
      </div>
    </VbenDropdownRadioMenu>
  </div>
</template>

<style scoped>
.language-trigger {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}

.language-label {
  font-size: 12px;
  line-height: 1;
  color: hsl(var(--foreground));
  white-space: nowrap;
  cursor: pointer;
}
</style>
