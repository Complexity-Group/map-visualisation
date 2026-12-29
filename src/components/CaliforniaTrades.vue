<script setup lang="ts">
/**
 * CaliforniaTrades.vue - The map, its timeline, and its list of trade partners.
 */

import { ref, onMounted, shallowRef, computed, watch, onBeforeUnmount } from 'vue';
import {
  map,
  tileLayer,
  geoJSON,
  featureGroup,
  type Map as LeafletMap,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.BigImage/dist/Leaflet.BigImage.min.css';

import type { Dataset, TradesData, TradePartner, GeoFeatureResolution } from '../types/trades';
import { osmTiles, worldBounds } from '../constants/geoData';
import { resolveAreas } from '../utils/geoResolver';
import { loadTrades, loadAndProcessGeoData } from '../services/dataService';
import { CustomBigImageControl, revokeActiveBlobUrl } from '../utils/CustomBigImageControl';

import AboutPanel from './AboutPanel.vue';
import MapLegend from './MapLegend.vue';
import PartnersPanel from './PartnersPanel.vue';
import TimelineBar from './TimelineBar.vue';

const props = defineProps<{
  datasets: Dataset[];
  active: Dataset;
}>();

defineEmits<{
  (e: 'select', dataset: Dataset): void;
}>();

const worldGeoJson = shallowRef<any>(null);
const usStatesGeoJson = shallowRef<any>(null);
const areasCache = new Map<string, GeoFeatureResolution[]>();

const getAreas = (partnerName: string): GeoFeatureResolution[] =>
  resolveAreas(partnerName, worldGeoJson.value, usStatesGeoJson.value, areasCache);

const mapContainer = ref<HTMLDivElement | null>(null);
const mapObject = shallowRef<LeafletMap | null>(null);
const mapLayers = shallowRef<Array<{ area: any; layer: any }>>([]);

const allTradesData = shallowRef<TradesData | null>(null);
const isLoading = ref(true);
const loadError = ref('');

const availableYears = computed(() => {
  if (!allTradesData.value) return [];
  const { imports, exports } = allTradesData.value;
  return Array.from(new Set([...imports, ...exports].map(d => d.year!))).sort((a, b) => a - b);
});

const selectedYearIndex = ref(0);
const isPlaying = ref(false);
let playInterval: ReturnType<typeof setInterval> | null = null;

const activeYear = computed(() => availableYears.value[selectedYearIndex.value] ?? null);

const partnersIn = (columns: TradesData['imports'] | undefined) =>
  new Set(columns?.find(c => c.year === activeYear.value)?.countries || []);
const activeImports = computed(() => partnersIn(allTradesData.value?.imports));
const activeExports = computed(() => partnersIn(allTradesData.value?.exports));

const combinedPartners = computed<TradePartner[]>(() => {
  const bordersLoaded = Boolean(worldGeoJson.value && usStatesGeoJson.value);
  return Array.from(new Set([...activeImports.value, ...activeExports.value]))
    .map(name => ({
      name,
      isImport: activeImports.value.has(name),
      isExport: activeExports.value.has(name),
      isOnMap: !bordersLoaded || getAreas(name).length > 0
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

const openPanel = ref<'partners' | 'about' | null>(null);
const isCapturing = ref(false);
const bigImageControlInstance = shallowRef<CustomBigImageControl | null>(null);

/** Loads the active dataset. The year stays the same when the reader changes tabs, and starts at the latest one. */
const loadDataset = async (dataset: Dataset) => {
  const year = activeYear.value;
  isLoading.value = true;
  loadError.value = '';
  try {
    const data = await loadTrades(dataset.source);
    if (dataset !== props.active) return;
    allTradesData.value = data;
    const sameYear = year === null ? -1 : availableYears.value.indexOf(year);
    selectedYearIndex.value = sameYear >= 0 ? sameYear : availableYears.value.length - 1;
  } catch (err) {
    if (dataset !== props.active) return;
    console.error('Failed to load trades data:', err);
    stopPlay();
    allTradesData.value = null;
    loadError.value = 'The trade data could not be loaded. Please try again later.';
  }
  isLoading.value = false;
};

const captureScreenshot = async () => {
  const control = bigImageControlInstance.value as any;
  if (isCapturing.value || !control) return;
  isCapturing.value = true;
  try {
    control.options.fileName = `California-${props.active.title.replace(/\s+/g, '-')}-${activeYear.value}`;
    control.options.exportFormat = 'jpeg';
    control.categoryTitle = `California's ${props.active.title}`;
    control.activeYear = activeYear.value;
    if (control._formatSelect) control._formatSelect.value = 'jpeg';
    await control._generateAndDownloadImage(1);
  } catch (err) {
    console.error('Failed to save the map image:', err);
  } finally {
    isCapturing.value = false;
  }
};

const stopPlay = () => {
  isPlaying.value = false;
  if (playInterval) {
    clearInterval(playInterval);
    playInterval = null;
  }
};

const togglePlay = () => {
  if (isPlaying.value) {
    stopPlay();
    return;
  }
  if (selectedYearIndex.value >= availableYears.value.length - 1) {
    selectedYearIndex.value = 0;
  }
  isPlaying.value = true;
  playInterval = setInterval(() => {
    if (selectedYearIndex.value < availableYears.value.length - 1) {
      selectedYearIndex.value++;
    } else {
      stopPlay();
    }
  }, 1500);
};

const selectYear = (index: number) => {
  stopPlay();
  selectedYearIndex.value = index;
};

const openingCenter: [number, number] = [20.0, -70.0];

const resetViewAndTimeline = () => {
  stopPlay();
  selectedYearIndex.value = Math.max(availableYears.value.length - 1, 0);
  mapObject.value?.closePopup();
  mapObject.value?.flyTo(openingCenter, mapObject.value.getMinZoom(), { duration: 0.8 });
};

const focusOnPartner = (partnerName: string) => {
  const areas = getAreas(partnerName).map(area => area.feature);
  const layers = mapLayers.value.filter(({ area }) => areas.includes(area)).map(({ layer }) => layer);
  if (!mapObject.value || layers.length === 0) return;
  mapObject.value.flyToBounds(featureGroup(layers).getBounds(), { padding: [80, 80], maxZoom: 5, duration: 1.2 });
  layers[0].openPopup();
};

/** Names come from a spreadsheet, so they are added as text and never as HTML. */
const popup = (title: string, text: string) => {
  const box = document.createElement('div');
  const heading = document.createElement('h3');
  const line = document.createElement('p');
  heading.textContent = title;
  line.textContent = text;
  box.append(heading, line);
  return box;
};

const drawArea = (area: any, style: any, hover: any, content: HTMLElement) => {
  const layer = geoJSON(area, { style: { weight: 1.5, lineJoin: 'round', ...style } })
    .bindPopup(content, { closeButton: false, className: 'map-popup', offset: [0, -4] })
    .on({
      mouseover: (e: any) => e.target.setStyle(hover),
      mouseout: (e: any) => e.target.setStyle({ weight: 1.5, ...style })
    })
    .addTo(mapObject.value!);
  return { area, layer };
};

const STYLES = {
  both: { style: { color: '#059669', fillColor: 'url(#pattern-both)', fillOpacity: 1 }, hover: { color: '#047857', weight: 2.5 } },
  imports: { style: { color: '#ea580c', fillColor: 'url(#pattern-stripes)', fillOpacity: 1 }, hover: { color: '#c2410c', weight: 2.5 } },
  exports: { style: { color: '#059669', fillColor: 'url(#pattern-dots)', fillOpacity: 1 }, hover: { color: '#047857', weight: 2.5 } },
  california: { style: { color: '#854d0e', fillColor: '#ca8a04', fillOpacity: 0.85 }, hover: { color: '#713f12', weight: 2.5 } }
};

const updateMapLayers = () => {
  if (!mapObject.value || !worldGeoJson.value || !usStatesGeoJson.value) return;
  mapLayers.value.forEach(({ layer }) => mapObject.value!.removeLayer(layer));

  const california = usStatesGeoJson.value.features.find((f: any) => f.properties.name === 'California');
  const partnersByArea = new Map<any, TradePartner[]>();
  combinedPartners.value.forEach(partner => {
    getAreas(partner.name).forEach(({ feature }) => {
      if (feature === california) return;
      partnersByArea.set(feature, [...(partnersByArea.get(feature) || []), partner]);
    });
  });

  const layers = Array.from(partnersByArea, ([area, partners]) => {
    const isImport = partners.some(p => p.isImport);
    const isExport = partners.some(p => p.isExport);
    const { style, hover } = isImport && isExport ? STYLES.both : isImport ? STYLES.imports : STYLES.exports;
    const role = isImport && isExport ? 'Imports and exports' : isImport ? 'Imports' : 'Exports';
    return drawArea(area, style, hover, popup(partners.map(p => p.name).join(', '), `${role}, ${activeYear.value}`));
  });
  layers.push(
    drawArea(california, STYLES.california.style, STYLES.california.hover, popup('California', 'The map shows its trade partners.'))
  );
  mapLayers.value = layers;
};

watch(combinedPartners, updateMapLayers);
watch(() => props.active, loadDataset);

const fitMinZoom = () => {
  const mapInst = mapObject.value;
  if (!mapInst) return;
  mapInst.invalidateSize({ animate: false });
  const minZoom = Math.max(mapInst.getBoundsZoom(worldBounds, true) + 0.02, 1);
  mapInst.setMinZoom(minZoom);
  if (mapInst.getZoom() < minZoom) mapInst.setZoom(minZoom);
};

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  if (!mapContainer.value) return;

  const mapInst = map(mapContainer.value, {
    minZoom: 1,
    maxZoom: 10,
    zoomSnap: 0,
    worldCopyJump: false,
    maxBounds: worldBounds,
    maxBoundsViscosity: 1.0,
    bounceAtZoomLimits: false
  });
  mapObject.value = mapInst;
  mapInst.setView(openingCenter, 1);
  fitMinZoom();
  mapInst.setView(openingCenter, mapInst.getMinZoom());

  tileLayer(osmTiles, {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    crossOrigin: 'anonymous',
    bounds: worldBounds,
    noWrap: true
  }).addTo(mapInst);

  loadDataset(props.active);

  loadAndProcessGeoData()
    .then(({ countriesJson, statesJson }) => {
      areasCache.clear();
      worldGeoJson.value = countriesJson;
      usStatesGeoJson.value = statesJson;
    })
    .catch(err => {
      console.error('Failed to load country and state borders:', err);
      loadError.value = 'The map could not be loaded. Please try again later.';
    });

  const bigImage = new CustomBigImageControl({ exportFormat: 'jpeg', maxScale: 3, minScale: 1 });
  bigImageControlInstance.value = bigImage;
  mapInst.addControl(bigImage);

  resizeObserver = new ResizeObserver(fitMinZoom);
  resizeObserver.observe(mapContainer.value);
});

onBeforeUnmount(() => {
  stopPlay();
  resizeObserver?.disconnect();
  revokeActiveBlobUrl();
  mapObject.value?.remove();
  mapObject.value = null;
});
</script>

<template>
  <main class="trade-map">
    <h1 class="hidden">California's Trade in Energy Sources and Uses</h1>

    <!-- Patterns for the map and the legend -->
    <svg class="patterns" width="0" height="0" aria-hidden="true">
      <defs>
        <pattern id="pattern-stripes" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="rgba(234, 88, 12, 0.16)" />
          <line x1="0" y1="0" x2="0" y2="9" stroke="#ea580c" stroke-width="1.6" />
        </pattern>
        <pattern id="pattern-dots" width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="rgba(5, 150, 105, 0.16)" />
          <circle cx="4.5" cy="4.5" r="1.5" fill="#059669" />
        </pattern>
        <pattern id="pattern-both" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="rgba(234, 88, 12, 0.07)" />
          <line x1="0" y1="0" x2="0" y2="9" stroke="#ea580c" stroke-width="1.6" />
          <circle cx="4.5" cy="4.5" r="1.5" fill="#059669" />
        </pattern>
      </defs>
    </svg>

    <div class="stage">
      <div ref="mapContainer" class="map-element"></div>

      <nav class="tabs" aria-label="Datasets">
        <button
          v-for="dataset in datasets"
          :key="dataset.id"
          type="button"
          :aria-pressed="dataset === active"
          @click="$emit('select', dataset)"
        >{{ dataset.title }}</button>
      </nav>

      <div v-if="!openPanel" class="panel-buttons">
        <button class="partners-button" type="button" @click="openPanel = 'partners'">
          Partners <b>{{ combinedPartners.length }}</b>
        </button>
        <button class="about-button" type="button" @click="openPanel = 'about'">About the data</button>
      </div>
      <PartnersPanel
        v-if="openPanel === 'partners'"
        :partners="combinedPartners"
        :year="activeYear"
        :imports-count="activeImports.size"
        :exports-count="activeExports.size"
        @focus="focusOnPartner"
        @close="openPanel = null"
      />
      <AboutPanel v-if="openPanel === 'about'" @close="openPanel = null" />

      <p v-if="loadError || isLoading" class="notice" role="status">{{ loadError || 'Loading trade data…' }}</p>
      <p v-else-if="allTradesData?.isSavedCopy" class="notice" role="status">
        The latest data could not be reached. This is a copy saved in August 2026.
      </p>
      <MapLegend />
    </div>

    <TimelineBar
      :years="availableYears"
      :year-index="selectedYearIndex"
      :is-playing="isPlaying"
      :is-capturing="isCapturing"
      @update:year-index="selectYear"
      @toggle-play="togglePlay"
      @reset="resetViewAndTimeline"
      @capture-screenshot="captureScreenshot"
    />
  </main>
</template>
