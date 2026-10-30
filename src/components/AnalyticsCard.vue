<script setup lang="ts">
defineProps<{
  totalPartners: number;
  importsCount: number;
  exportsCount: number;
  isCollapsed: boolean;
}>();

defineEmits<{
  (e: 'toggle'): void;
}>();
</script>

<template>
  <div class="dock-card analytics-card" :class="{ 'collapsed': isCollapsed }">
    <div class="dock-card-header clickable" @click="$emit('toggle')">
      <div class="header-title-row">
        <span class="dock-icon">📊</span>
        <span class="dock-card-title">
          <span class="title-full">Connections Analytics</span>
          <span class="title-short">Analytics</span>
        </span>
      </div>
      <button class="dock-toggle-btn" type="button" :title="isCollapsed ? 'Expand Analytics' : 'Collapse Analytics'">
        {{ isCollapsed ? '▲' : '▼' }}
      </button>
    </div>

    <div v-show="!isCollapsed" class="dock-card-body analytics-body">
      <div class="stat-grid">
        <div class="stat-box">
          <span class="stat-val">{{ totalPartners }}</span>
          <span class="stat-label">Total Partners</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">{{ importsCount }}</span>
          <span class="stat-label">Imports</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">{{ exportsCount }}</span>
          <span class="stat-label">Exports</span>
        </div>
      </div>
    </div>
  </div>
</template>
