<script setup lang="ts">
/** TimelineBar.vue - The year, what changed in it, the number of partners over time, and the controls. */
import { computed } from 'vue';
import { MOMENT_YEARS, momentIn, NEW_SOURCE_YEAR } from '../constants/moments';
import type { YearOfTrade } from '../types/trades';

const props = defineProps<{
  history: YearOfTrade[];
  yearIndex: number;
  isPlaying: boolean;
  isCapturing: boolean;
  previousStop: number | undefined;
  nextStop: number | undefined;
}>();

const emit = defineEmits<{
  (e: 'update:yearIndex', val: number): void;
  (e: 'step', index: number | undefined): void;
  (e: 'togglePlay'): void;
  (e: 'reset'): void;
  (e: 'captureScreenshot'): void;
}>();

const isEmpty = computed(() => props.history.length === 0);
const last = computed(() => Math.max(props.history.length - 1, 1));
const current = computed(() => props.history[props.yearIndex]);
const moment = computed(() => (current.value ? momentIn(current.value.year)?.title : ''));

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** Names up to three partners, and counts the rest. */
const list = (names: string[]) =>
  names.length > 3 ? '' : `: ${names.map(name => name.replace(/^United States( Territory)? - /, '')).join(', ')}`;

const change = computed(() => {
  const entry = current.value;
  if (!entry) return '';
  const total = count(entry.partners.length, 'partner');
  if (props.yearIndex === 0) return total;
  const parts = [
    entry.added.length && `${entry.added.length} new${list(entry.added)}`,
    entry.ended.length && `${entry.ended.length} ended${list(entry.ended)}`,
    entry.turned && `${entry.turned} changed between imports, exports, and both`
  ].filter(Boolean);
  if (entry.year === NEW_SOURCE_YEAR) parts.push('a more detailed source begins');
  return `${total}. ${parts.length ? parts.join('; ').replace(/^./, c => c.toUpperCase()) : 'No change from the year before'}`;
});

const most = computed(() => Math.max(1, ...props.history.map(entry => entry.partners.length)));
/** Outline of the number of partners, drawn in steps because the lists hold for whole years. */
const outline = computed(() =>
  props.history.map((entry, i) => `${i ? 'H' + (i - 0.5) : 'M0'}${i ? 'V' : ' '}${most.value - entry.partners.length}`).join('') + `H${last.value}`
);

const placeOf = (year: number) => {
  const index = props.history.findIndex(entry => entry.year === year);
  return index < 0 ? null : { index, left: `${(index / last.value) * 100}%` };
};
const newSource = computed(() => placeOf(NEW_SOURCE_YEAR));
const marks = computed(() => MOMENT_YEARS.flatMap(year => {
  const place = placeOf(year);
  return place ? [{ year, title: momentIn(year)!.title, ...place }] : [];
}));
</script>

<template>
  <div class="timeline">
    <p class="year-notes"><b v-if="moment">{{ moment }}</b> <span>{{ change }}</span></p>

    <div class="controls">
      <button type="button" :disabled="isEmpty" @click="$emit('togglePlay')">{{ isPlaying ? 'Pause' : 'Play' }}</button>
      <button class="step" type="button" title="Previous change" aria-label="Previous change" :disabled="previousStop === undefined" @click="$emit('step', previousStop)">‹</button>
      <button class="step" type="button" title="Next change" aria-label="Next change" :disabled="nextStop === undefined" @click="$emit('step', nextStop)">›</button>
      <output class="year">{{ current?.year }}</output>
    </div>

    <div class="slider">
      <div class="chart">
        <svg
          v-if="!isEmpty"
          :viewBox="`0 0 ${last} ${most}`"
          preserveAspectRatio="none"
          role="img"
          :aria-label="`Number of partners per year, at most ${most}`"
        >
          <path class="area" :d="`${outline}V${most}H0Z`" />
          <path class="line" :d="outline" />
        </svg>
        <span v-if="!isEmpty" class="chart-title">Partners per year</span>
        <span v-if="newSource" class="new-source" :style="{ left: newSource.left }"><span>New source, {{ NEW_SOURCE_YEAR }}</span></span>
        <span v-if="!isEmpty" class="now" :style="{ left: `${(yearIndex / last) * 100}%` }"></span>
      </div>
      <input
        type="range"
        aria-label="Year"
        :min="0"
        :max="Math.max(history.length - 1, 0)"
        :value="yearIndex"
        :aria-valuetext="current ? `${current.year}, ${current.partners.length} partners` : ''"
        :disabled="isEmpty"
        @input="(e) => emit('update:yearIndex', Number((e.target as HTMLInputElement).value))"
      />
      <div class="moments" role="group" aria-label="Key moments">
        <button
          v-for="mark in marks"
          :key="mark.year"
          type="button"
          :style="{ left: mark.left }"
          :title="mark.title"
          :aria-label="`${mark.year}: ${mark.title}`"
          @click="$emit('step', mark.index)"
        >{{ mark.year }}</button>
        <span v-if="!isEmpty" class="end" aria-hidden="true">{{ history[history.length - 1].year }}</span>
      </div>
    </div>

    <div class="controls">
      <button type="button" title="Show the whole map and the latest year" @click="$emit('reset')">Reset</button>
      <button type="button" title="Save this year's map as a JPEG image" :disabled="isCapturing || isEmpty" @click="$emit('captureScreenshot')">
        {{ isCapturing ? 'Saving…' : 'Save image' }}
      </button>
    </div>
  </div>
</template>
