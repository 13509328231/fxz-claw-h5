<script setup lang="ts">
defineProps<{
  title: string;
}>();
</script>

<template>
  <section class="page page--center">
    <div class="empty-state">
      <div class="empty-state__icon"></div>
      <h2 class="empty-state__title">{{ title }}</h2>
      <p class="empty-state__desc">当前为占位区域，后续按业务模块补充内容即可。</p>
    </div>
  </section>
</template>
