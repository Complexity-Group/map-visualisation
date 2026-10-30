<script setup lang="ts">
defineProps<{
  title: string;
  themeMode: 'light' | 'dark';
  isCollapsed: boolean;
}>();

defineEmits<{
  (e: 'toggle'): void;
}>();
</script>

<template>
  <div class="dock-card legend-card" :class="{ 'collapsed': isCollapsed }">
    <div class="dock-card-header legend-header" @click="$emit('toggle')">
      <div class="legend-title-group">
        <span class="legend-icon">🗺️</span>
        <span class="legend-title">
          <span class="title-full">Trade Legend</span>
          <span class="title-short">Legend</span>
        </span>
      </div>
      <button class="legend-toggle-btn" type="button" :title="isCollapsed ? 'Expand Legend' : 'Collapse Legend'">
        {{ isCollapsed ? '▲' : '▼' }}
      </button>
    </div>

    <div v-show="!isCollapsed" class="legend-body">
      <!-- Import / Category Inflow -->
      <div class="legend-item">
        <svg class="legend-swatch" width="20" height="20">
          <rect width="20" height="20" rx="4"
            :fill="themeMode === 'dark' ? 'url(#colorblind-stripes)' : 'url(#colorblind-stripes-light)'"
            :stroke="themeMode === 'dark' ? '#f97316' : '#ea580c'" stroke-width="1.5" />
        </svg>
        <div class="legend-text">
          <span class="legend-label">{{ title }} (Imports)</span>
          <span class="legend-sub">Orange Diagonal Lines</span>
        </div>
      </div>

      <!-- Export / Category Outflow -->
      <div class="legend-item">
        <svg class="legend-swatch" width="20" height="20">
          <rect width="20" height="20" rx="4"
            :fill="themeMode === 'dark' ? 'url(#colorblind-dots)' : 'url(#colorblind-dots-light)'"
            :stroke="themeMode === 'dark' ? '#10b981' : '#059669'" stroke-width="1.5" />
        </svg>
        <div class="legend-text">
          <span class="legend-label">{{ title }} (Exports)</span>
          <span class="legend-sub">Green Dots</span>
        </div>
      </div>

      <!-- Both Import & Export -->
      <div class="legend-item">
        <svg class="legend-swatch" width="20" height="20">
          <rect width="20" height="20" rx="4"
            :fill="themeMode === 'dark' ? 'url(#colorblind-both)' : 'url(#colorblind-both-light)'"
            :stroke="themeMode === 'dark' ? '#10b981' : '#059669'" stroke-width="1.5" />
        </svg>
        <div class="legend-text">
          <span class="legend-label">Both (Imports & Exports)</span>
          <span class="legend-sub">Orange Lines + Green Dots</span>
        </div>
      </div>

      <!-- California Hub -->
      <div class="legend-item">
        <svg class="legend-swatch" width="20" height="20">
          <rect width="20" height="20" rx="4" fill="#ca8a04" stroke="#854d0e" stroke-width="1.5" />
        </svg>
        <div class="legend-text">
          <span class="legend-label">California (Trade Hub)</span>
          <span class="legend-sub">Solid Dark Yellow</span>
        </div>
      </div>
    </div>
  </div>
</template>
