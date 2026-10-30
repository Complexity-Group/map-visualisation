<script setup lang="ts">
defineProps<{
  activeYear: number | null;
  availableYears: number[];
  selectedYearIndex: number;
  isPlaying: boolean;
  isCapturing: boolean;
  isCollapsed: boolean;
}>();

defineEmits<{
  (e: 'update:selectedYearIndex', val: number): void;
  (e: 'togglePlay'): void;
  (e: 'stopPlay'): void;
  (e: 'reset'): void;
  (e: 'captureScreenshot'): void;
  (e: 'toggle'): void;
}>();
</script>

<template>
  <div class="dock-card timeline-card" :class="{ 'collapsed': isCollapsed }">
    <div class="dock-card-header timeline-header clickable" @click="$emit('toggle')">
      <div class="timeline-title-wrap">
        <span class="dock-icon">⏱️</span>
        <span class="timeline-prefix"><span class="title-full">YEAR:</span></span>
        <span class="highlight-year">{{ activeYear }}</span>
      </div>
      <div class="header-right-actions">
        <div class="action-btn-group" @click.stop>
          <button class="reset-btn" @click="$emit('reset')" title="Reset zoom to whole map and year to earliest">
            <span>↺ Reset</span>
          </button>
          <button class="play-btn" @click="$emit('togglePlay')" :class="{ playing: isPlaying }" :title="isPlaying ? 'Pause Timeline' : 'Play Timeline'">
            <span v-if="isPlaying">⏸ Pause</span>
            <span v-else>▶ Play</span>
          </button>
          <button class="screenshot-btn" @click="$emit('captureScreenshot')" :disabled="isCapturing" title="Download JPEG Screenshot of current year">
            <span v-if="isCapturing">⏳ Capturing...</span>
            <span v-else>📸 JPEG</span>
          </button>
        </div>
        <button class="dock-toggle-btn" type="button" :title="isCollapsed ? 'Expand Timeline' : 'Collapse Timeline'">
          {{ isCollapsed ? '▲' : '▼' }}
        </button>
      </div>
    </div>

    <div v-show="!isCollapsed" class="timeline-card-body">
      <div class="slider-container">
        <input
          type="range"
          :min="0"
          :max="availableYears.length - 1"
          :value="selectedYearIndex"
          class="timeline-slider"
          @input="(e) => { $emit('stopPlay'); $emit('update:selectedYearIndex', Number((e.target as HTMLInputElement).value)); }"
        />
        <div class="slider-labels" v-if="availableYears.length > 0">
          <span>{{ availableYears[0] }}</span>
          <span v-if="availableYears.length > 2">{{ availableYears[Math.floor((availableYears.length - 1) / 2)] }}</span>
          <span>{{ availableYears[availableYears.length - 1] }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
