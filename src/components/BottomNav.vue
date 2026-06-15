<script setup lang="ts">
import { Home, Message, My } from '@nutui/icons-vue';
import { computed } from 'vue';

type TabKey = 'space' | 'chat' | 'mine';

interface TabItem {
  key: TabKey;
  label: string;
}

const props = defineProps<{
  items: TabItem[];
  activeKey: TabKey;
}>();

const emit = defineEmits<{
  change: [key: TabKey];
}>();

const iconMap = {
  space: Home,
  chat: Message,
  mine: My,
} as const;

const modelValue = computed({
  get: () => props.activeKey,
  set: (value: string | number) => {
    emit('change', value as TabKey);
  },
});

function beforeSwitch(_: unknown, next: string | number) {
  return props.items.some((item) => item.key === next);
}
</script>

<template>
  <div class="bottom-nav-wrap">
    <nut-tabbar
      v-model="modelValue"
      safe-area-inset-bottom
      :placeholder="false"
      active-color="#2563EB"
      unactive-color="#64748B"
      :before-switch="beforeSwitch"
    >
      <nut-tabbar-item
        v-for="item in props.items"
        :key="item.key"
        :name="item.key"
        :tab-title="item.label"
      >
        <template #icon="{ active }">
          <component
            :is="iconMap[item.key]"
            :color="active ? '#2563EB' : '#94A3B8'"
            width="22"
            height="22"
          />
        </template>
      </nut-tabbar-item>
    </nut-tabbar>
  </div>
</template>
