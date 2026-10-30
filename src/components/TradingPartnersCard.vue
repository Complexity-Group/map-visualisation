<script setup lang="ts">
import type { TradePartner } from '../types/trades';

defineProps<{
  partners: TradePartner[];
  isLoading: boolean;
  isCollapsed: boolean;
  getCoordinates: (name: string) => [number, number] | null;
}>();

defineEmits<{
  (e: 'focus', name: string): void;
  (e: 'toggle'): void;
}>();
</script>

<template>
  <div class="dock-card partners-card" :class="{ 'collapsed': isCollapsed }">
    <div class="dock-card-header clickable" @click="$emit('toggle')">
      <div class="header-title-row">
        <span class="dock-icon">⚓</span>
        <span class="dock-card-title">
          <span class="title-full">Trading Partners</span>
          <span class="title-short">Partners</span>
        </span>
        <span class="count-badge">{{ partners.length }}</span>
      </div>
      <button class="dock-toggle-btn" type="button" :title="isCollapsed ? 'Expand Partners' : 'Collapse Partners'">
        {{ isCollapsed ? '▲' : '▼' }}
      </button>
    </div>

    <div v-show="!isCollapsed" class="dock-card-body partners-scroll-body">
      <div v-if="isLoading" class="no-data-msg">Loading spreadsheet database...</div>
      <template v-else>
        <div class="location-list">
          <button
            v-for="partner in partners"
            :key="partner.name"
            class="location-card partner-card"
            @click="$emit('focus', partner.name)"
            :title="'Focus on ' + partner.name"
          >
            <div class="location-info">
              <span class="icon">⚓</span>
              <div class="card-details">
                <div class="partner-title-row">
                  <h4 class="loc-title">{{ partner.name }}</h4>
                  <div class="trade-badges">
                    <span v-if="partner.isImport && partner.isExport" class="badge both-badge">Both</span>
                    <template v-else>
                      <span v-if="partner.isImport" class="badge import-badge">Imp</span>
                      <span v-if="partner.isExport" class="badge export-badge">Exp</span>
                    </template>
                  </div>
                </div>
                <p class="loc-coords" v-if="getCoordinates(partner.name)">
                  {{ getCoordinates(partner.name)![0].toFixed(2) }}°, {{ getCoordinates(partner.name)![1].toFixed(2) }}°
                </p>
              </div>
            </div>
          </button>
          <div v-if="partners.length === 0" class="no-data-msg">
            No registered trade partners found for this year.
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
