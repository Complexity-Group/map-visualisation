<script setup lang="ts">
defineProps<{
  years: number[];
  yearIndex: number;
  isPlaying: boolean;
  isCapturing: boolean;
}>();

defineEmits<{
  (e: 'update:yearIndex', val: number): void;
  (e: 'togglePlay'): void;
  (e: 'reset'): void;
  (e: 'captureScreenshot'): void;
}>();
</script>

<template>
  <div class="timeline">
    <button type="button" :disabled="years.length === 0" @click="$emit('togglePlay')">{{ isPlaying ? 'Pause' : 'Play' }}</button>
    <output class="year">{{ years[yearIndex] }}</output>
    <div class="slider">
      <input
        type="range"
        aria-label="Year"
        :min="0"
        :max="Math.max(years.length - 1, 0)"
        :value="yearIndex"
        :aria-valuetext="String(years[yearIndex] ?? '')"
        :disabled="years.length === 0"
        @input="(e) => $emit('update:yearIndex', Number((e.target as HTMLInputElement).value))"
      />
      <div class="ends" aria-hidden="true"><span>{{ years[0] }}</span><span>{{ years[years.length - 1] }}</span></div>
    </div>
    <button type="button" title="Show the whole map and the latest year" @click="$emit('reset')">Reset</button>
    <button type="button" title="Save this year's map as a JPEG image" :disabled="isCapturing || years.length === 0" @click="$emit('captureScreenshot')">
      {{ isCapturing ? 'Saving…' : 'Save image' }}
    </button>
  </div>
</template>
