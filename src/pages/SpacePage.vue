<script setup lang="ts">
import { HeartFill, Search } from '@nutui/icons-vue';

const regions = [
  { key: 'province', mark: '省', label: '全省' },
  { key: 'fuzhou', mark: '福', label: '福州' },
  { key: 'xiamen', mark: '厦', label: '厦门' },
  { key: 'putian', mark: '莆', label: '莆田' },
  { key: 'sanming', mark: '明', label: '三明' },
] as const;

const categories = ['热门', '市场', '财务', '计划建设', '网络运维'] as const;

const tools = [
  {
    id: 'general',
    title: '解方AI问答助手-通用',
    desc: '由战略客户部解决方案室创建的问答智能体，结合解决方案通用场景精品方案回答...',
    owner: '政企部',
    usage: '1.4k+次使用',
    icon: '/space-tools/qa-tool.svg',
  },
  {
    id: 'ops',
    title: '泉承载运维工具',
    desc: '提供智能问答与辅助分析能力，查询运维核心信息。',
    owner: '泉州公司',
    usage: '523次使用',
    icon: '/space-tools/ops-tool.svg',
  },
  {
    id: 'training',
    title: 'AI+福小训',
    desc: '构建学训考评牵引闭环，赋能一线能力提升。',
    owner: '市场部',
    usage: '432次使用',
    icon: '/space-tools/training-tool.svg',
  },
  {
    id: 'finance',
    title: '财务报账小助手',
    desc: '为业务部门提供财务方面的指导和参考。',
    owner: '财务部',
    usage: '386次使用',
    icon: '/space-tools/finance-tool.svg',
  },
] as const;
</script>

<template>
  <section class="page space-page" aria-label="移空间">
    <label class="space-market-search">
      <Search width="20" height="20" color="#020617" />
      <input type="search" placeholder="搜索你感兴趣的" />
    </label>

    <section class="space-region-card" aria-label="地区入口">
      <div class="space-region-grid">
        <button v-for="region in regions" :key="region.key" class="space-region-item" type="button">
          <span class="space-region-item__icon">{{ region.mark }}</span>
          <span class="space-region-item__label">{{ region.label }}</span>
        </button>
      </div>
      <div class="space-region-page" aria-hidden="true">
        <span class="space-region-page__active"></span>
        <span></span>
      </div>
    </section>

    <nav class="space-category-tabs" aria-label="工具分类">
      <button
        v-for="category in categories"
        :key="category"
        class="space-category-tabs__item"
        :class="{ 'space-category-tabs__item--active': category === '热门' }"
        type="button"
      >
        {{ category }}
      </button>
    </nav>

    <div class="space-tool-list">
      <article v-for="tool in tools" :key="tool.id" class="space-tool-card">
        <img class="space-tool-card__icon" :src="tool.icon" alt="" aria-hidden="true" />
        <div class="space-tool-card__body">
          <h2>{{ tool.title }}</h2>
          <p>{{ tool.desc }}</p>
          <div class="space-tool-card__meta">@{{ tool.owner }} <span>{{ tool.usage }}</span></div>
        </div>
        <button class="space-tool-card__favorite" type="button" aria-label="收藏工具">
          <HeartFill width="28" height="28" color="#D7D7D7" />
          <span aria-hidden="true">+</span>
        </button>
      </article>
    </div>
  </section>
</template>
