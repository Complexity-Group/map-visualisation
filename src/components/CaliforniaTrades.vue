<script setup lang="ts">
/**
 * CaliforniaTrades.vue - Interactive Map Visualisation Component
 * Orchestrates map state, timeline controls, data loading, and geospatial rendering.
 */

import { ref, onMounted, shallowRef, computed, watch, onBeforeUnmount } from 'vue';
import {
  map,
  tileLayer,
  geoJSON,
  featureGroup,
  type Map as LeafletMap,
  type Layer
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.BigImage/dist/Leaflet.BigImage.min.css';

import type { TradesData, TradePartner, GeoFeatureResolution } from '../types/trades';
import { osmTiles, worldBounds } from '../constants/geoData';
import { resolveGeoJsonFeature, getPartnerCoordinates } from '../utils/geoResolver';
import { parseSheetColumns, loadAndProcessGeoData } from '../services/dataService';
import { CustomBigImageControl, revokeActiveBlobUrl } from '../utils/CustomBigImageControl';

import TradeLegendCard from './TradeLegendCard.vue';
import TimelineCard from './TimelineCard.vue';
import TradingPartnersCard from './TradingPartnersCard.vue';
import AnalyticsCard from './AnalyticsCard.vue';

const props = defineProps<{
  dataSource: string;
  title: string;
  activeTab: 'sources' | 'sources-no-food' | 'uses';
}>();

const emit = defineEmits<{
  (e: 'switchTab', tab: 'sources' | 'sources-no-food' | 'uses'): void;
}>();

const worldGeoJson = ref<any>(null);
const usStatesGeoJson = ref<any>(null);
const featureResolutionCache = new Map<string, GeoFeatureResolution | null>();

const getGeoJsonFeature = (partnerName: string): GeoFeatureResolution | null => {
  return resolveGeoJsonFeature(
    partnerName,
    worldGeoJson.value,
    usStatesGeoJson.value,
    featureResolutionCache
  );
};

const getPartnerCoords = (partnerName: string): [number, number] | null => {
  return getPartnerCoordinates(partnerName, getGeoJsonFeature(partnerName));
};

const mapContainer = ref<HTMLDivElement | null>(null);
const mapObject = shallowRef<LeafletMap | null>(null);
const currentTileLayer = shallowRef<Layer | null>(null);

const themeMode = ref<'light' | 'dark'>('light');
const allTradesData = ref<TradesData | null>(null);

const availableYears = computed(() => {
  if (!allTradesData.value) return [];
  const importYears = allTradesData.value.imports.map(d => d.year!);
  const exportYears = allTradesData.value.exports.map(d => d.year!);
  const union = Array.from(new Set([...importYears, ...exportYears]));
  return union.sort((a, b) => a - b);
});

const selectedYearIndex = ref(0);
const isLoading = ref(true);
const isPlaying = ref(false);
let playInterval: ReturnType<typeof setInterval> | null = null;
const mapLayers = shallowRef<Layer[]>([]);

const activeYear = computed(() => availableYears.value[selectedYearIndex.value] || null);

const activeImports = computed(() => {
  if (!activeYear.value || !allTradesData.value) return [];
  const found = allTradesData.value.imports.find(c => c.year === activeYear.value);
  return found?.countries || [];
});

const activeExports = computed(() => {
  if (!activeYear.value || !allTradesData.value) return [];
  const found = allTradesData.value.exports.find(c => c.year === activeYear.value);
  return found?.countries || [];
});

const combinedPartners = computed<TradePartner[]>(() => {
  const list: TradePartner[] = [];
  const uniqueNames = Array.from(new Set([...activeImports.value, ...activeExports.value]));

  uniqueNames.forEach(name => {
    list.push({
      name,
      isImport: activeImports.value.includes(name),
      isExport: activeExports.value.includes(name)
    });
  });

  return list.sort((a, b) => a.name.localeCompare(b.name));
});

const setTileLayer = () => {
  if (!mapObject.value) return;

  if (currentTileLayer.value) {
    mapObject.value.removeLayer(currentTileLayer.value);
  }

  const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  currentTileLayer.value = tileLayer(osmTiles, {
    maxZoom: 18,
    attribution,
    crossOrigin: 'anonymous',
    bounds: worldBounds,
    noWrap: true
  }).addTo(mapObject.value);
};

const isCapturing = ref(false);
const isLegendCollapsed = ref(true);
const isTimelineCollapsed = ref(false);
const isPartnersCollapsed = ref(true);
const isAnalyticsCollapsed = ref(true);

const toggleCard = (card: 'legend' | 'timeline' | 'partners' | 'analytics') => {
  const isMobile = typeof window !== 'undefined' ? window.innerWidth <= 768 : false;
  if (card === 'legend') {
    const willOpen = isLegendCollapsed.value;
    isLegendCollapsed.value = !willOpen;
    if (isMobile && willOpen) {
      isTimelineCollapsed.value = true;
      isPartnersCollapsed.value = true;
      isAnalyticsCollapsed.value = true;
    }
  } else if (card === 'timeline') {
    const willOpen = isTimelineCollapsed.value;
    isTimelineCollapsed.value = !willOpen;
    if (isMobile && willOpen) {
      isLegendCollapsed.value = true;
      isPartnersCollapsed.value = true;
      isAnalyticsCollapsed.value = true;
    }
  } else if (card === 'partners') {
    const willOpen = isPartnersCollapsed.value;
    isPartnersCollapsed.value = !willOpen;
    if (isMobile && willOpen) {
      isLegendCollapsed.value = true;
      isTimelineCollapsed.value = true;
      isAnalyticsCollapsed.value = true;
    }
  } else if (card === 'analytics') {
    const willOpen = isAnalyticsCollapsed.value;
    isAnalyticsCollapsed.value = !willOpen;
    if (isMobile && willOpen) {
      isLegendCollapsed.value = true;
      isTimelineCollapsed.value = true;
      isPartnersCollapsed.value = true;
    }
  }
};

const bigImageControlInstance = shallowRef<CustomBigImageControl | null>(null);

const captureScreenshot = async () => {
  if (isCapturing.value || !bigImageControlInstance.value) return;
  isCapturing.value = true;

  try {
    const sanitizedTitle = props.title ? props.title.replace(/[']/g, '').replace(/[\/\s]+/g, '-') : 'Map-Visualization';
    const fileName = `${sanitizedTitle}-${activeYear.value || 'Map'}`;
    bigImageControlInstance.value.options.fileName = fileName;
    bigImageControlInstance.value.options.exportFormat = 'jpeg';
    (bigImageControlInstance.value as any).categoryTitle = props.title;
    (bigImageControlInstance.value as any).activeYear = activeYear.value;
    if ((bigImageControlInstance.value as any)._formatSelect) {
      (bigImageControlInstance.value as any)._formatSelect.value = 'jpeg';
    }

    await bigImageControlInstance.value._generateAndDownloadImage(1);
  } catch (err) {
    console.error('Failed to capture screenshot via Leaflet.BigImage:', err);
  } finally {
    isCapturing.value = false;
  }
};

const togglePlay = () => {
  if (isPlaying.value) {
    stopPlay();
  } else {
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
  }
};

const stopPlay = () => {
  isPlaying.value = false;
  if (playInterval) {
    clearInterval(playInterval);
    playInterval = null;
  }
};

const resetViewAndTimeline = () => {
  stopPlay();
  selectedYearIndex.value = 0;
  if (mapObject.value) {
    const minZ = mapObject.value.getMinZoom ? mapObject.value.getMinZoom() : 2.0;
    mapObject.value.flyTo([20.0, -70.0], minZ, { duration: 0.8 });
    mapObject.value.closePopup();
  }
};

const focusOnLocation = (partnerName: string) => {
  const res = getGeoJsonFeature(partnerName);
  if (res && mapObject.value) {
    const matchingLayers = mapLayers.value.filter((l: any) => {
      if (l.feature === res.feature) return true;
      if (l.getLayers) {
        return l.getLayers().some((sub: any) => sub.feature === res.feature);
      }
      return false;
    });

    if (matchingLayers.length > 0) {
      const group = featureGroup(matchingLayers);
      const bounds = group.getBounds();
      if (bounds.isValid()) {
        mapObject.value.flyToBounds(bounds, {
          padding: [80, 80],
          maxZoom: 5,
          duration: 1.2
        });
        matchingLayers[0].openPopup();
        return;
      }
    }
  }

  const coords = getPartnerCoords(partnerName);
  if (coords && mapObject.value) {
    mapObject.value.flyTo(coords, 4, {
      duration: 1.2
    });
  }
};

const clearLayers = () => {
  if (mapObject.value) {
    mapLayers.value.forEach(layer => {
      mapObject.value!.removeLayer(layer);
    });
    mapLayers.value = [];
  }
};

const updateMapLayers = () => {
  if (!mapObject.value || isLoading.value || !worldGeoJson.value || !usStatesGeoJson.value) return;
  clearLayers();

  const newLayers: Layer[] = [];

  const setupHover = (geoLayer: any, hoverColor: string, baseColor: string) => {
    geoLayer.on({
      mouseover: (e: any) => {
        const layer = e.target;
        layer.setStyle({
          color: hoverColor,
          weight: 2.5
        });
      },
      mouseout: (e: any) => {
        const layer = e.target;
        layer.setStyle({
          color: baseColor,
          weight: 1.5
        });
      }
    });
  };

  const featureGroupMap = new Map<string, {
    feature: any;
    type: 'country' | 'state';
    partners: Array<{ name: string; isImport: boolean; isExport: boolean }>;
  }>();

  combinedPartners.value.forEach(partner => {
    const res = getGeoJsonFeature(partner.name);
    if (res) {
      const { feature, type } = res;
      if (type === 'state' && feature.properties.name === 'California') {
        return;
      }
      const key = type === 'state' 
        ? `state:${feature.properties.name}` 
        : `country:${feature.properties.NAME}`;

      if (!featureGroupMap.has(key)) {
        featureGroupMap.set(key, { feature, type, partners: [] });
      }
      featureGroupMap.get(key)!.partners.push(partner);
    }
  });

  featureGroupMap.forEach(({ feature, partners }) => {
    const isImport = partners.some(p => p.isImport);
    const isExport = partners.some(p => p.isExport);
    const displayName = partners.map(p => p.name).join(' & ');

    let tradeRoleText = '';
    if (isImport && isExport) {
      tradeRoleText = 'Import & Export Partner';
    } else if (isImport) {
      tradeRoleText = 'Import Partner';
    } else {
      tradeRoleText = 'Export Partner';
    }

    const popupHtml = `
      <div class="custom-map-popup-card">
        <div class="popup-card-content">
          <h4 class="popup-card-title">${displayName}</h4>
          <p class="popup-card-description">Historical ${tradeRoleText.toLowerCase()} with California in the year ${activeYear.value}.</p>
          <div class="popup-card-footer">
            <span class="popup-card-tag">${tradeRoleText}</span>
            <span class="popup-card-coords">Region Highlighted</span>
          </div>
        </div>
      </div>
    `;

    if (isImport && isExport) {
      const bothLayer = geoJSON(feature, {
        style: {
          color: themeMode.value === 'dark' ? '#10b981' : '#059669',
          weight: 1.5,
          fillColor: themeMode.value === 'dark' ? 'url(#colorblind-both)' : 'url(#colorblind-both-light)',
          fillOpacity: 1.0,
          lineJoin: 'round'
        }
      }).addTo(mapObject.value!);

      bothLayer.bindPopup(popupHtml, {
        closeButton: false,
        className: 'custom-leaflet-popup',
        offset: [0, -10]
      });
      setupHover(bothLayer, themeMode.value === 'dark' ? '#34d399' : '#047857', themeMode.value === 'dark' ? '#10b981' : '#059669');
      newLayers.push(bothLayer);
    } else if (isImport) {
      const impLayer = geoJSON(feature, {
        style: {
          color: themeMode.value === 'dark' ? '#f97316' : '#ea580c',
          weight: 1.5,
          fillColor: themeMode.value === 'dark' ? 'url(#colorblind-stripes)' : 'url(#colorblind-stripes-light)',
          fillOpacity: 1.0,
          lineJoin: 'round'
        }
      }).addTo(mapObject.value!);

      impLayer.bindPopup(popupHtml, {
        closeButton: false,
        className: 'custom-leaflet-popup',
        offset: [0, -10]
      });
      setupHover(impLayer, themeMode.value === 'dark' ? '#fb923c' : '#c2410c', themeMode.value === 'dark' ? '#f97316' : '#ea580c');
      newLayers.push(impLayer);
    } else if (isExport) {
      const expLayer = geoJSON(feature, {
        style: {
          color: themeMode.value === 'dark' ? '#10b981' : '#059669',
          weight: 1.5,
          fillColor: themeMode.value === 'dark' ? 'url(#colorblind-dots)' : 'url(#colorblind-dots-light)',
          fillOpacity: 1.0,
          lineJoin: 'round'
        }
      }).addTo(mapObject.value!);

      expLayer.bindPopup(popupHtml, {
        closeButton: false,
        className: 'custom-leaflet-popup',
        offset: [0, -10]
      });
      setupHover(expLayer, themeMode.value === 'dark' ? '#34d399' : '#047857', themeMode.value === 'dark' ? '#10b981' : '#059669');
      newLayers.push(expLayer);
    }
  });

  if (usStatesGeoJson.value) {
    const caliFeature = usStatesGeoJson.value.features.find((f: any) => f.properties.name === 'California');
    if (caliFeature) {
      const caliLayer = geoJSON(caliFeature, {
        style: {
          color: '#854d0e',
          weight: 2,
          fillColor: '#ca8a04',
          fillOpacity: 0.85,
          lineJoin: 'round'
        }
      }).addTo(mapObject.value!);

      const caliPopupHtml = `
        <div class="custom-map-popup-card">
          <div class="popup-card-content">
            <h4 class="popup-card-title">California</h4>
            <p class="popup-card-description">State of California (Primary Trade Hub)</p>
            <div class="popup-card-footer">
              <span class="popup-card-tag" style="background: rgba(202, 138, 4, 0.2); color: #854d0e;">Home Region</span>
              <span class="popup-card-coords">Anchor Base</span>
            </div>
          </div>
        </div>
      `;

      caliLayer.bindPopup(caliPopupHtml, {
        closeButton: false,
        className: 'custom-leaflet-popup',
        offset: [0, -10]
      });

      caliLayer.on({
        mouseover: (e: any) => {
          e.target.setStyle({ color: '#713f12', weight: 2.5, fillOpacity: 0.95 });
        },
        mouseout: (e: any) => {
          e.target.setStyle({ color: '#854d0e', weight: 2, fillOpacity: 0.85 });
        }
      });

      newLayers.push(caliLayer);
    }
  }

  mapLayers.value = newLayers;

  if (newLayers.length > 0 && !isPlaying.value && isInitialLoad.value) {
    isInitialLoad.value = false;
    const group = featureGroup(newLayers);
    const bounds = group.getBounds();
    if (bounds.isValid()) {
      mapObject.value.fitBounds(bounds, {
        padding: [30, 30],
        maxZoom: 4.5,
        animate: false
      });
    }
  }
};

const isInitialLoad = ref(true);

watch(combinedPartners, () => {
  updateMapLayers();
});

onMounted(() => {
  if (!mapContainer.value) return;

  const mapInst = map(mapContainer.value, {
    minZoom: 1.5,
    maxZoom: 10,
    zoomSnap: 0,
    worldCopyJump: false,
    maxBounds: worldBounds,
    maxBoundsViscosity: 1.0,
    bounceAtZoomLimits: false
  });
  mapObject.value = mapInst;

  setTileLayer();

  mapInst.invalidateSize({ animate: false });
  const computedMinZoom = Math.max(mapInst.getBoundsZoom(worldBounds, true) + 0.02, 1.5);
  mapInst.setMinZoom(computedMinZoom);
  mapInst.setMaxBounds(worldBounds);
  mapInst.setView([20.0, -70.0], computedMinZoom);

  const dockEl = document.querySelector('.bottom-dock-container') as HTMLElement | null;
  if (dockEl) {
    dockEl.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    dockEl.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
    dockEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  parseSheetColumns(props.dataSource)
    .then((data) => {
      isLoading.value = false;
      allTradesData.value = data;
      selectedYearIndex.value = 0;
    })
    .catch((err) => {
      console.error('Failed to parse trades data:', err);
      isLoading.value = false;
    });

  loadAndProcessGeoData()
    .then(({ countriesJson, statesJson }) => {
      worldGeoJson.value = countriesJson;
      usStatesGeoJson.value = statesJson;
      featureResolutionCache.clear();
      updateMapLayers();
    })
    .catch(err => console.error('Failed to load GeoJSON databases:', err));

  const bigImage = new CustomBigImageControl({
    position: 'topright',
    title: 'Export Map as Image',
    downloadTitle: 'Download JPEG',
    exportFormat: 'jpeg',
    fileName: `${props.title ? props.title.replace(/[']/g, '').replace(/[\/\s]+/g, '-') : 'Map-Visualization'}-${activeYear.value || 'Map'}`,
    maxScale: 3,
    minScale: 1
  });
  (bigImage as any).categoryTitle = props.title;
  (bigImage as any).activeYear = activeYear.value;
  bigImageControlInstance.value = bigImage;
  mapInst.addControl(bigImage);

  window.addEventListener('resize', handleResize);
});

watch([() => props.title, activeYear], () => {
  if (bigImageControlInstance.value) {
    const sanitizedTitle = props.title ? props.title.replace(/[']/g, '').replace(/[\/\s]+/g, '-') : 'Map-Visualization';
    bigImageControlInstance.value.options.fileName = `${sanitizedTitle}-${activeYear.value || 'Map'}`;
    (bigImageControlInstance.value as any).categoryTitle = props.title;
    (bigImageControlInstance.value as any).activeYear = activeYear.value;
  }
}, { immediate: true });

const handleResize = () => {
  if (mapObject.value) {
    mapObject.value.invalidateSize({ animate: false });
    const dynamicMinZoom = Math.max(mapObject.value.getBoundsZoom(worldBounds, true) + 0.02, 1.5);
    mapObject.value.setMinZoom(dynamicMinZoom);
    mapObject.value.setMaxBounds(worldBounds);
    if (mapObject.value.getZoom() < dynamicMinZoom) {
      mapObject.value.setZoom(dynamicMinZoom);
    }
  }
};

onBeforeUnmount(() => {
  stopPlay();
  window.removeEventListener('resize', handleResize);
  revokeActiveBlobUrl();
  if (bigImageControlInstance.value && mapObject.value) {
    mapObject.value.removeControl(bigImageControlInstance.value);
    bigImageControlInstance.value = null;
  }
  if (mapObject.value) {
    mapObject.value.remove();
    mapObject.value = null;
  }
});
</script>

<template>
  <div class="dashboard" :class="themeMode">
    <main class="map-view">
      <!-- Floating Pill Tab Navigation inside Map View for Perfect Center Positioning -->
      <nav class="floating-tabs-nav">
        <!-- 1. Energy Sources -->
        <button class="tab-pill-btn" :class="{ active: activeTab === 'sources' }" @click="emit('switchTab', 'sources')">
          <span class="tab-label-full">⚡ Energy Sources</span>
          <span class="tab-label-short">⚡ Sources</span>
        </button>
        <!-- 2. Energy Sources w/out Food -->
        <button class="tab-pill-btn" :class="{ active: activeTab === 'sources-no-food' }" @click="emit('switchTab', 'sources-no-food')">
          <span class="tab-label-full">⚡ Energy Sources w/out Food</span>
          <span class="tab-label-short">⚡ Sources (No Food)</span>
        </button>
        <!-- 3. Energy Uses -->
        <button class="tab-pill-btn" :class="{ active: activeTab === 'uses' }" @click="emit('switchTab', 'uses')">
          <span class="tab-label-full">🏭 Energy Uses</span>
          <span class="tab-label-short">🏭 Uses</span>
        </button>
      </nav>

      <!-- Bottom Dock: Legend in bottom-left corner + 3 blocks from left panel next to it -->
      <div class="bottom-dock-container">
        <!-- 0. Trade Legend Block (Moved to bottom left corner) -->
        <TradeLegendCard
          :title="title"
          :theme-mode="themeMode"
          :is-collapsed="isLegendCollapsed"
          @toggle="toggleCard('legend')"
        />

        <!-- 1. Interactive Timeline Block -->
        <TimelineCard
          :active-year="activeYear"
          :available-years="availableYears"
          :selected-year-index="selectedYearIndex"
          :is-playing="isPlaying"
          :is-capturing="isCapturing"
          :is-collapsed="isTimelineCollapsed"
          @update:selected-year-index="(val) => selectedYearIndex = val"
          @toggle-play="togglePlay"
          @stop-play="stopPlay"
          @reset="resetViewAndTimeline"
          @capture-screenshot="captureScreenshot"
          @toggle="toggleCard('timeline')"
        />

        <!-- 2. Trading Partners Block -->
        <TradingPartnersCard
          :partners="combinedPartners"
          :is-loading="isLoading"
          :is-collapsed="isPartnersCollapsed"
          :get-coordinates="getPartnerCoords"
          @focus="focusOnLocation"
          @toggle="toggleCard('partners')"
        />

        <!-- 3. Connections Analytics Block -->
        <AnalyticsCard
          :total-partners="combinedPartners.length"
          :imports-count="activeImports.length"
          :exports-count="activeExports.length"
          :is-collapsed="isAnalyticsCollapsed"
          @toggle="toggleCard('analytics')"
        />
      </div>

      <div ref="mapContainer" class="map-element">
        <!-- Hidden SVG pattern definitions inside map container for screenshot capture compatibility -->
        <svg width="0" height="0" style="position: absolute; pointer-events: none; z-index: -1;">
          <defs>
            <!-- Dark Mode Diagonal Stripe Pattern (Import - Orange Lines) -->
            <pattern id="colorblind-stripes" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="rgba(249, 115, 22, 0.20)" />
              <line x1="0" y1="0" x2="0" y2="9" stroke="#f97316" stroke-width="1.6" />
            </pattern>

            <!-- Light Mode Diagonal Stripe Pattern (Import - Orange Lines) -->
            <pattern id="colorblind-stripes-light" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="rgba(234, 88, 12, 0.16)" />
              <line x1="0" y1="0" x2="0" y2="9" stroke="#ea580c" stroke-width="1.6" />
            </pattern>

            <!-- Dark Mode Dot Pattern (Export - Green Dots) -->
            <pattern id="colorblind-dots" width="9" height="9" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="rgba(16, 185, 129, 0.20)" />
              <circle cx="4.5" cy="4.5" r="1.5" fill="#10b981" />
            </pattern>

            <!-- Light Mode Dot Pattern (Export - Green Dots) -->
            <pattern id="colorblind-dots-light" width="9" height="9" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="rgba(5, 150, 105, 0.16)" />
              <circle cx="4.5" cy="4.5" r="1.5" fill="#059669" />
            </pattern>

            <!-- Dark Mode Both Pattern (Import + Export: Orange Lines + Green Dots) -->
            <pattern id="colorblind-both" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="rgba(249, 115, 22, 0.08)" />
              <line x1="0" y1="0" x2="0" y2="9" stroke="#f97316" stroke-width="1.6" />
              <circle cx="4.5" cy="4.5" r="1.5" fill="#10b981" />
            </pattern>

            <!-- Light Mode Both Pattern (Import + Export: Orange Lines + Green Dots) -->
            <pattern id="colorblind-both-light" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <rect width="9" height="9" fill="rgba(234, 88, 12, 0.07)" />
              <line x1="0" y1="0" x2="0" y2="9" stroke="#ea580c" stroke-width="1.6" />
              <circle cx="4.5" cy="4.5" r="1.5" fill="#059669" />
            </pattern>
          </defs>
        </svg>
      </div>
    </main>
  </div>
</template>

<style>
@import "./CaliforniaTrades.css";
</style>