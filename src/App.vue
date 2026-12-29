<script setup lang="ts">
/**
 * App.vue - Root component. Holds the datasets and the selected tab.
 */

import { shallowRef } from 'vue';
import CaliforniaTrades from './components/CaliforniaTrades.vue';
import type { Dataset } from './types/trades';

const datasets: Dataset[] = [
  {
    id: 'sources',
    title: 'Energy Sources',
    source: { sheetId: '1oJoqz6jeqosqrdmpV-xmdahXt7c33hF3JygEKmF1uNA', savedCopy: 'data/energy_sources.xlsx' }
  },
  {
    id: 'uses',
    title: 'Energy Uses',
    source: { sheetId: '1rYqMxqs9HRAnR76y_7wgg37UDHAlLTCB7wxeUm1m4uU', savedCopy: 'data/energy_uses.xlsx' }
  }
];

const active = shallowRef<Dataset>(datasets[0]);
</script>

<template>
  <CaliforniaTrades :datasets="datasets" :active="active" @select="(dataset) => (active = dataset)" />
</template>

<style>
@import "./App.css";
</style>
