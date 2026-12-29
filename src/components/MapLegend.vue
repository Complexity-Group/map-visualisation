<script setup lang="ts">
import { CALIFORNIA, COLORS } from '../constants/tradeStyles';

const items = [
  { label: 'Imports', fill: 'url(#pattern-imports)', stroke: COLORS.imports },
  { label: 'Exports', fill: 'url(#pattern-exports)', stroke: COLORS.exports },
  { label: 'Both', fill: 'url(#pattern-both)', stroke: COLORS.both },
  { label: 'California', ...CALIFORNIA }
];
</script>

<template>
  <ul class="legend" aria-label="Legend">
    <li v-for="item in items" :key="item.label">
      <svg width="18" height="18" aria-hidden="true">
        <rect x=".75" y=".75" width="16.5" height="16.5" :fill="item.fill" :stroke="item.stroke" stroke-width="1.5" />
      </svg>{{ item.label }}
    </li>
  </ul>
</template>
