<script setup lang="ts">
/**
 * CaliforniaTrades.vue - The map, its timeline, and its list of trade partners.
 */

import { ref, onMounted, shallowRef, computed, watch, nextTick, onBeforeUnmount } from 'vue';
import {
  map,
  tileLayer,
  geoJSON,
  featureGroup,
  type Map as LeafletMap,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.BigImage/dist/Leaflet.BigImage.min.css';

import type { Dataset, TradesData, GeoFeatureResolution } from '../types/trades';
import { CALIFORNIA, COLORS, ROLE_NAMES, type Role } from '../constants/tradeStyles';
import { momentIn } from '../constants/moments';
import { osmTiles, worldBounds } from '../constants/geoData';
import { resolveAreas } from '../utils/geoResolver';
import { buildHistory, placeHistory } from '../utils/tradeHistory';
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

const allTradesData = shallowRef<TradesData | null>(null);
const isLoading = ref(true);
const loadError = ref('');

/** Every year of the active dataset, worked out once when the data or the borders arrive. */
const history = computed(() =>
  allTradesData.value
    ? buildHistory(allTradesData.value, getAreas, Boolean(worldGeoJson.value && usStatesGeoJson.value))
    : []
);

const selectedYearIndex = ref(0);
const isPlaying = ref(false);
let playInterval: ReturnType<typeof setInterval> | null = null;

const current = computed(() => history.value[selectedYearIndex.value] ?? null);
const activeYear = computed(() => current.value?.year ?? null);

/** Years the change buttons and Play stop at: any change in partners, and the key moments. */
const stops = computed(() =>
  history.value.flatMap((entry, index) => (entry.hasChange || momentIn(entry.year)?.year === entry.year ? [index] : []))
);
const previousStop = computed(() => stops.value.filter(index => index < selectedYearIndex.value).pop());
const nextStop = computed(() => stops.value.find(index => index > selectedYearIndex.value));

const openPanel = ref<'partners' | 'about' | null>(null);
const isCapturing = ref(false);
const bigImageControlInstance = shallowRef<CustomBigImageControl | null>(null);

/** Loads the active dataset. The year stays the same when the reader changes tabs, and starts at the latest one. */
const loadDataset = async (dataset: Dataset) => {
  isLoading.value = true;
  loadError.value = '';
  try {
    const data = await loadTrades(dataset.source);
    if (dataset !== props.active) return;
    const year = activeYear.value;
    allTradesData.value = data;
    const sameYear = history.value.findIndex(entry => entry.year === year);
    selectedYearIndex.value = sameYear >= 0 ? sameYear : history.value.length - 1;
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
    await control._generateAndDownloadImage(2);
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

/** Moves to a year where something changed, and outlines the new partners for a moment. */
const goTo = (index: number | undefined) => {
  if (index === undefined) return;
  selectedYearIndex.value = index;
  highlightNewPartners();
};

const togglePlay = () => {
  if (isPlaying.value) {
    stopPlay();
    return;
  }
  if (nextStop.value === undefined) selectedYearIndex.value = 0;
  isPlaying.value = true;
  playInterval = setInterval(() => {
    goTo(nextStop.value);
    if (nextStop.value === undefined) stopPlay();
  }, 1800);
};

const selectYear = (index: number) => {
  stopPlay();
  selectedYearIndex.value = index;
};

const step = (index: number | undefined) => {
  stopPlay();
  goTo(index);
};

const openingCenter: [number, number] = [20.0, -70.0];

const resetViewAndTimeline = () => {
  stopPlay();
  selectedYearIndex.value = Math.max(history.value.length - 1, 0);
  mapObject.value?.closePopup();
  mapObject.value?.flyTo(openingCenter, mapObject.value.getMinZoom(), { duration: 0.8 });
};

const focusOnPartner = (partnerName: string) => {
  const layers = getAreas(partnerName).flatMap(({ feature }) => drawn.get(feature)?.layer ?? []);
  if (!mapObject.value || layers.length === 0) return;
  mapObject.value.flyToBounds(featureGroup(layers).getBounds(), { padding: [80, 80], maxZoom: 5, duration: 1.2 });
  layers[0].openPopup();
};

/** Names come from a spreadsheet, so they are added as text and never as HTML. */
const popup = (title: string, lines: string[]) => {
  const box = document.createElement('div');
  const heading = document.createElement('h3');
  heading.textContent = title;
  box.append(heading, ...lines.map(text => {
    const line = document.createElement('p');
    line.textContent = text;
    return line;
  }));
  return box;
};

const placePopup = (area: any) => {
  const place = current.value?.places.get(area);
  if (!place) return popup(area.properties.NAME ?? area.properties.name, []);
  const { imports, exports } = placeHistory(history.value, area);
  return popup(place.names.join(', '), [
    `${ROLE_NAMES[roleOf(place)]} in ${activeYear.value}`,
    ...(imports ? [`Years with imports: ${imports}`] : []),
    ...(exports ? [`Years with exports: ${exports}`] : [])
  ]);
};

const roleOf = (place: { isImport: boolean; isExport: boolean }): Role =>
  place.isImport && place.isExport ? 'both' : place.isImport ? 'imports' : 'exports';

const styleOf = (role: Role | 'california') =>
  role === 'california'
    ? { weight: 1.5, color: CALIFORNIA.stroke, fillColor: CALIFORNIA.fill, fillOpacity: 0.85 }
    : { weight: 1.5, color: COLORS[role], fillColor: `url(#pattern-${role})`, fillOpacity: 1 };

/** Areas now on the map. Layers are kept between years, so only what changed is drawn again. */
type Drawn = { layer: any; role: Role | 'california' };
const drawn = new Map<any, Drawn>();
const layerCache = new Map<any, any>();

const draw = (area: any, role: Drawn['role'], content: () => HTMLElement) => {
  const entry = drawn.get(area);
  if (entry) {
    if (entry.role !== role) {
      entry.role = role;
      entry.layer.setStyle(styleOf(role));
    }
    if (entry.layer.isPopupOpen()) entry.layer.getPopup().update();
    return;
  }
  let layer = layerCache.get(area);
  if (!layer) {
    layer = geoJSON(area, { style: { lineJoin: 'round' } })
      .bindPopup(content, { closeButton: false, className: 'map-popup', offset: [0, -4], maxWidth: 260, maxHeight: 220 })
      .on({
        mouseover: () => layer.setStyle({ weight: 3 }),
        mouseout: () => layer.setStyle({ weight: 1.5 })
      });
    layerCache.set(area, layer);
  }
  layer.setStyle(styleOf(role));
  layer.addTo(mapObject.value!);
  // The United States and Spain also contain areas that are drawn on their own
  if (['United States of America', 'Spain'].includes(area.properties.NAME)) layer.bringToBack();
  drawn.set(area, { layer, role });
};

const updateMapLayers = () => {
  if (!mapObject.value || !worldGeoJson.value || !usStatesGeoJson.value) return;
  clearHighlight();
  const california = usStatesGeoJson.value.features.find((f: any) => f.properties.name === 'California');
  const places = current.value?.places ?? new Map();
  drawn.forEach(({ layer }, area) => {
    if (area === california || places.has(area)) return;
    layer.remove();
    drawn.delete(area);
  });
  places.forEach((place, area) => {
    if (area !== california) draw(area, roleOf(place), () => placePopup(area));
  });
  draw(california, 'california', () => popup('California', ['The map shows its trade partners.']));
  drawn.get(california)!.layer.bringToFront();
};

let highlighted: Drawn[] = [];
let highlightTimer: ReturnType<typeof setTimeout> | undefined;

const clearHighlight = () => {
  clearTimeout(highlightTimer);
  highlighted.forEach(({ layer, role }) => layer.setStyle(styleOf(role)));
  highlighted = [];
};

const highlightNewPartners = async () => {
  await nextTick();
  clearHighlight();
  highlighted = Array.from(current.value?.addedPlaces ?? [], area => drawn.get(area)).filter(entry => entry !== undefined);
  highlighted.forEach(({ layer }) => {
    layer.setStyle({ color: '#22211d', weight: 3 });
    layer.bringToFront();
  });
  highlightTimer = setTimeout(clearHighlight, 1500);
};

watch(current, updateMapLayers);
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
  clearTimeout(highlightTimer);
  resizeObserver?.disconnect();
  revokeActiveBlobUrl();
  mapObject.value?.remove();
  mapObject.value = null;
});
</script>

<template>
  <main class="trade-map" @keydown.esc="openPanel = null">
    <h1 class="hidden">California's Trade in Energy Sources and Uses</h1>

    <!-- Patterns for the map and the legend -->
    <svg class="patterns" width="0" height="0" aria-hidden="true">
      <defs>
        <pattern
          v-for="(color, role) in COLORS"
          :id="`pattern-${role}`"
          :key="role"
          width="9"
          height="9"
          patternTransform="rotate(45 0 0)"
          patternUnits="userSpaceOnUse"
        >
          <rect width="9" height="9" :fill="color" fill-opacity=".18" />
          <line v-if="role !== 'exports'" x1="0" y1="0" x2="0" y2="9" :stroke="color" stroke-width="1.6" />
          <circle v-if="role !== 'imports'" cx="4.5" cy="4.5" r="1.5" :fill="color" />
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
      <p class="description">{{ active.description }}</p>

      <div v-if="!openPanel" class="panel-buttons">
        <button class="partners-button" type="button" @click="openPanel = 'partners'">
          Partners <b>{{ current?.partners.length ?? 0 }}</b>
        </button>
        <button class="about-button" type="button" @click="openPanel = 'about'">About the data</button>
      </div>
      <PartnersPanel
        v-if="openPanel === 'partners'"
        :partners="current?.partners ?? []"
        :year="activeYear"
        :imports-count="current?.importsCount ?? 0"
        :exports-count="current?.exportsCount ?? 0"
        @focus="focusOnPartner"
        @close="openPanel = null"
      />
      <AboutPanel v-if="openPanel === 'about'" :datasets="datasets" @close="openPanel = null" />

      <p v-if="loadError || isLoading" class="notice" role="status">{{ loadError || 'Loading trade data…' }}</p>
      <p v-else-if="allTradesData?.isSavedCopy" class="notice" role="status">
        The latest data could not be reached. This is a copy saved in December 2026.
      </p>
      <MapLegend />
    </div>

    <TimelineBar
      :history="history"
      :year-index="selectedYearIndex"
      :is-playing="isPlaying"
      :is-capturing="isCapturing"
      @update:year-index="selectYear"
      :previous-stop="previousStop"
      :next-stop="nextStop"
      @step="step"
      @toggle-play="togglePlay"
      @reset="resetViewAndTimeline"
      @capture-screenshot="captureScreenshot"
    />
  </main>
</template>
