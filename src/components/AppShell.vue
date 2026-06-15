<script setup lang="ts">
defineProps<{
  title: string;
  hideBottomSpacing?: boolean;
  hideNav?: boolean;
}>();
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--no-bottom-space': hideBottomSpacing, 'app-shell--no-nav': hideNav }">
    <nut-navbar v-if="!hideNav" class="shell-navbar" safe-area-inset-top :border="false" :placeholder="true">
      <template #left>
        <slot name="nav-left"></slot>
      </template>
      <template #content>
        <slot name="nav-title">{{ title }}</slot>
      </template>
      <template #right>
        <slot name="nav-right"></slot>
      </template>
    </nut-navbar>

    <main class="app-shell__content">
      <slot />
    </main>

    <footer class="app-shell__bottom">
      <slot name="bottom" />
    </footer>
  </div>
</template>
