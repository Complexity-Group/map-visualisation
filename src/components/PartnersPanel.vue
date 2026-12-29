<script setup lang="ts">
import type { TradePartner } from '../types/trades';

defineProps<{
  partners: TradePartner[];
  year: number | null;
  importsCount: number;
  exportsCount: number;
}>();

defineEmits<{
  (e: 'focus', name: string): void;
  (e: 'close'): void;
}>();

const role = (p: TradePartner) => (p.isImport && p.isExport ? 'Both' : p.isImport ? 'Imports' : 'Exports');
</script>

<template>
  <section class="panel partners" aria-label="Trade partners">
    <header>
      <h2>Trade partners, {{ year }}</h2>
      <p>Imports from {{ importsCount }}, exports to {{ exportsCount }}</p>
      <button class="close" type="button" aria-label="Close the list of partners" @click="$emit('close')">×</button>
    </header>
    <p v-if="partners.length === 0" class="empty">No trade partners are recorded for this year.</p>
    <ul v-else>
      <li v-for="partner in partners" :key="partner.name">
        <button v-if="partner.isOnMap" type="button" @click="$emit('focus', partner.name)">
          <span>{{ partner.name }}</span><small>{{ role(partner) }}</small>
        </button>
        <div v-else>
          <span>{{ partner.name }}<em>Not shown on the map</em></span><small>{{ role(partner) }}</small>
        </div>
      </li>
    </ul>
  </section>
</template>
