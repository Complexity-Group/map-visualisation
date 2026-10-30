/**
 * Custom Leaflet.BigImage subclass enhanced with MultiPolygon support & colorblind pattern rendering
 */

import { BigImageControl, type BigImageControlOptions } from 'leaflet.BigImage';
import { Point, Bounds, TileLayer, Marker, Circle, Path } from 'leaflet';
import { osmTiles } from '../constants/geoData';

// Helper to extract all coordinate rings from a single Polygon or MultiPolygon
export function extractRings(latlngs: any): any[][] {
  if (!Array.isArray(latlngs) || latlngs.length === 0) return [];
  if (latlngs[0] && typeof latlngs[0].lat === 'number') {
    return [latlngs];
  }
  const rings: any[][] = [];
  for (const item of latlngs) {
    rings.push(...extractRings(item));
  }
  return rings;
}

// Helper to create a scaled-down canvas pattern matching the SVG colorblind patterns
export function getCanvasPattern(
  ctx: CanvasRenderingContext2D,
  type: 'stripes' | 'dots' | 'both',
  lineColor: string = '#ea580c',
  dotColor: string = '#059669'
): CanvasPattern | string {
  const pCanvas = document.createElement('canvas');
  if (type === 'stripes') {
    pCanvas.width = 12;
    pCanvas.height = 12;
    const pctx = pCanvas.getContext('2d');
    if (!pctx) return lineColor;
    pctx.fillStyle = lineColor;
    pctx.globalAlpha = 0.10;
    pctx.fillRect(0, 0, 12, 12);
    pctx.globalAlpha = 0.85;
    pctx.strokeStyle = lineColor; // Orange lines
    pctx.lineWidth = 1.6;
    pctx.beginPath();
    pctx.moveTo(0, 0); pctx.lineTo(12, 12);
    pctx.moveTo(-3, 9); pctx.lineTo(3, 15);
    pctx.moveTo(9, -3); pctx.lineTo(15, 3);
    pctx.stroke();
    return ctx.createPattern(pCanvas, 'repeat') || lineColor;
  } else if (type === 'dots') {
    pCanvas.width = 12;
    pCanvas.height = 12;
    const pctx = pCanvas.getContext('2d');
    if (!pctx) return dotColor;
    pctx.fillStyle = dotColor;
    pctx.globalAlpha = 0.10;
    pctx.fillRect(0, 0, 12, 12);
    pctx.globalAlpha = 0.85;
    pctx.fillStyle = dotColor; // Green dots
    pctx.beginPath();
    pctx.arc(6, 6, 1.6, 0, Math.PI * 2);
    pctx.fill();
    return ctx.createPattern(pCanvas, 'repeat') || dotColor;
  } else if (type === 'both') {
    // Both: Smaller orange diagonal lines + smaller green dots
    pCanvas.width = 12;
    pCanvas.height = 12;
    const pctx = pCanvas.getContext('2d');
    if (!pctx) return lineColor;

    // Subtle background tint
    pctx.fillStyle = lineColor;
    pctx.globalAlpha = 0.07;
    pctx.fillRect(0, 0, 12, 12);

    // 1. Scaled down orange lines
    pctx.globalAlpha = 0.85;
    pctx.strokeStyle = lineColor; // Orange (#ea580c)
    pctx.lineWidth = 1.6;
    pctx.beginPath();
    pctx.moveTo(0, 0); pctx.lineTo(12, 12);
    pctx.moveTo(-3, 9); pctx.lineTo(3, 15);
    pctx.moveTo(9, -3); pctx.lineTo(15, 3);
    pctx.stroke();

    // 2. Scaled down green dots
    pctx.fillStyle = dotColor; // Green (#059669)
    pctx.globalAlpha = 0.90;
    pctx.beginPath();
    pctx.arc(3, 9, 1.5, 0, Math.PI * 2);
    pctx.arc(9, 3, 1.5, 0, Math.PI * 2);
    pctx.fill();

    return ctx.createPattern(pCanvas, 'repeat') || lineColor;
  }
  return lineColor;
}

// Check if an image or ImageBitmap is fully loaded and ready to draw
export function isImageDrawable(img: any): boolean {
  if (!img) return false;
  if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
    return img.width > 0 && img.height > 0;
  }
  if (img instanceof HTMLImageElement) {
    return img.complete && img.naturalWidth > 0;
  }
  return true;
}

// Helper to construct exact tile URL for given coordinates
export function getTileUrlForCoords(layer: any, x: number, y: number, z: number): string {
  const template = layer?._url || osmTiles;
  const subdomains = layer?.options?.subdomains || ['a', 'b', 'c'];
  const s = Array.isArray(subdomains) && subdomains.length > 0
    ? subdomains[Math.abs(x + y) % subdomains.length]
    : (typeof subdomains === 'string' && subdomains.length > 0 ? subdomains[0] : 'a');
  return template
    .replace('{s}', s)
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
    .replace('{r}', '');
}

// Helper to load tile image reliably with CORS anonymous and multiple fallback strategies
export async function loadTileImage(url: string): Promise<HTMLImageElement | ImageBitmap | null> {
  const imgPromise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 6000);

    img.onload = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(img);
      }
    };

    img.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    };

    img.src = url;
  });

  const resultImg = await imgPromise;
  if (resultImg && isImageDrawable(resultImg)) {
    return resultImg;
  }

  // Strategy 2: fetch with CORS -> Blob -> ImageBitmap or Object URL
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (response.ok) {
      const blob = await response.blob();
      if (typeof createImageBitmap === 'function') {
        return await createImageBitmap(blob);
      }
      const objectUrl = URL.createObjectURL(blob);
      return await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = objectUrl;
      });
    }
  } catch (e) {
    console.warn('[BigImage] Tile fetch fallback failed for:', url, e);
  }

  return null;
}

let activeBlobUrl: string | null = null;

export const revokeActiveBlobUrl = () => {
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
};

export class CustomBigImageControl extends BigImageControl {
  constructor(options?: BigImageControlOptions) {
    super({
      position: 'topright',
      title: 'Export Map as Image',
      downloadTitle: 'Download JPEG',
      exportFormat: 'jpeg',
      maxScale: 3,
      minScale: 1,
      ...options
    });
  }

  // Override onAdd to completely hide default on-map export button while keeping control functional
  onAdd(map: any) {
    const container = super.onAdd ? super.onAdd(map) : document.createElement('div');
    if (container) {
      container.style.display = 'none';
      container.style.visibility = 'hidden';
      container.style.pointerEvents = 'none';
      container.style.width = '0px';
      container.style.height = '0px';
    }
    return container;
  }

  // Override parameter panel creation to fix Leaflet.BigImage webp selection bug
  _buildParametersPanel() {
    super._buildParametersPanel();
    if ((this as any)._formatSelect) {
      (this as any)._formatSelect.value = 'jpeg';
    }
  }

  // Handle mobile resolution scaling if user clicks download directly on BigImage panel
  async _handleDownload() {
    const isMobile = window.innerWidth <= 768;
    const targetElement = (this as any)._map?.getContainer();
    const originalWidthStyle = targetElement?.style.width || '';
    const originalHeightStyle = targetElement?.style.height || '';

    if (isMobile && targetElement) {
      targetElement.style.width = '1200px';
      targetElement.style.height = '650px';
      (this as any)._map?.invalidateSize({ animate: false });
    }

    try {
      await super._handleDownload();
    } finally {
      if (isMobile && targetElement) {
        targetElement.style.width = originalWidthStyle;
        targetElement.style.height = originalHeightStyle;
        (this as any)._map?.invalidateSize({ animate: false });
      }
    }
  }

  // Extract all rings across single or multi-part polygons
  _processPath(layer: any) {
    if (layer._mRadius || !layer._latlngs) return;

    const exportZoom = (this as any).zoom || 2;
    const rawLatLngs = layer.getLatLngs ? layer.getLatLngs() : layer._latlngs;
    const allRings = extractRings(rawLatLngs);

    const ringsParts: Point[][] = [];
    let hasVisiblePoints = false;

    allRings.forEach(ring => {
      const ringParts: Point[] = [];
      ring.forEach(latLng => {
        // Project at the exact zoom level (exportZoom = 2) matching tiles
        const pt = (this as any)._map.project(latLng, exportZoom);
        const pixelPoint = new Point(
          pt.x - (this as any).bounds.min.x,
          pt.y - (this as any).bounds.min.y
        );
        ringParts.push(pixelPoint);
        if (pixelPoint.x >= 0 && pixelPoint.y >= 0 && pixelPoint.x <= 1024 && pixelPoint.y <= 768) {
          hasVisiblePoints = true;
        }
      });
      if (ringParts.length > 0) {
        ringsParts.push(ringParts);
      }
    });

    if (hasVisiblePoints && ringsParts.length > 0) {
      (this as any).paths[layer._leaflet_id] = {
        ringsParts,
        closed: layer.options.fill,
        options: layer.options
      };
    }
  }

  // Draw all polygon rings cleanly
  _drawPath(pathData: any) {
    const { ringsParts, parts, closed, options } = pathData;
    const ctx = (this as any).ctx as CanvasRenderingContext2D;
    const rings: Point[][] = ringsParts || (parts ? [parts] : []);

    ctx.beginPath();
    rings.forEach(ring => {
      ring.forEach((point, index) => {
        ctx[index === 0 ? 'moveTo' : 'lineTo'](point.x, point.y);
      });
      if (closed) ctx.closePath();
    });

    this._applyPathStyle(options);
  }

  // Apply fill patterns & stroke to Canvas 2D without corrupting canvas or obscuring tiles
  _applyPathStyle(options: any) {
    const ctx = (this as any).ctx as CanvasRenderingContext2D;

    if (options.fill) {
      ctx.globalAlpha = options.fillOpacity ?? 0.85;
      let fillStyle = options.fillColor || options.color || '#3388ff';

      if (typeof fillStyle === 'string' && fillStyle.startsWith('url(')) {
        if (fillStyle.includes('stripes')) {
          fillStyle = getCanvasPattern(ctx, 'stripes', '#ea580c');
        } else if (fillStyle.includes('dots')) {
          fillStyle = getCanvasPattern(ctx, 'dots', '#ea580c', '#059669');
        } else if (fillStyle.includes('both')) {
          fillStyle = getCanvasPattern(ctx, 'both', '#ea580c', '#059669');
        } else {
          fillStyle = options.color || '#ea580c';
        }
        ctx.globalAlpha = 0.92;
      }

      ctx.fillStyle = fillStyle;
      ctx.fill(options.fillRule || 'evenodd');
    }

    if (options.stroke !== false && (options.weight ?? 3) !== 0) {
      if (ctx.setLineDash) {
        ctx.setLineDash(options.dashArray || []);
      }
      ctx.globalAlpha = options.opacity ?? 1;
      ctx.lineWidth = options.weight ?? 3;
      ctx.strokeStyle = options.color || '#3388ff';
      ctx.lineCap = options.lineCap || 'round';
      ctx.lineJoin = options.lineJoin || 'round';
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  // Robust layer processor ensuring TileLayer, Markers, Paths, and Circles are properly collected
  async _processLayers() {
    const layerPromises: Promise<void>[] = [];
    let tileLayerFound = false;

    (this as any)._map.eachLayer((layer: any) => {
      if (layer instanceof TileLayer || layer._url || typeof layer.getTileUrl === 'function') {
        tileLayerFound = true;
        layerPromises.push(this._processTileLayer(layer));
      } else if (layer instanceof Marker || layer._icon) {
        layerPromises.push((this as any)._processMarker(layer));
      } else if (layer instanceof Circle || (layer._radius && !layer._latlngs)) {
        (this as any)._processCircle(layer);
      } else if (layer instanceof Path || layer._latlngs) {
        this._processPath(layer);
      }
    });

    if (!tileLayerFound) {
      const fallbackLayer = {
        _leaflet_id: 'default-osm',
        _url: osmTiles,
        options: { opacity: 1 }
      };
      layerPromises.push(this._processTileLayer(fallbackLayer));
    }

    await Promise.allSettled(layerPromises);
  }

  // Load all 12 global world tiles at zoom 2 covering -180° to +180° and +85° to -64°
  async _processTileLayer(layer: any) {
    const layerId = layer._leaflet_id || 'osm-base-layer';
    (this as any).tilesImgs[layerId] = {};
    const tileSize = 256;
    const zoom = 2;

    const tilePromises: Promise<void>[] = [];

    // 4 columns (X: 0..3), 3 rows (Y: 0..2) = 1024x768 pixels covering all inhabited continents
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 4; i++) {
        const tilePos = new Point(i * tileSize, j * tileSize);
        tilePromises.push(this._loadDirectTile(layer, layerId, i, j, zoom, tilePos, tileSize));
      }
    }

    await Promise.allSettled(tilePromises);
  }

  // Load tile with CORS anonymous and multiple fallback strategies
  async _loadDirectTile(layer: any, layerId: string | number, x: number, y: number, z: number, tilePos: Point, tileSize: number): Promise<void> {
    const imgKey = `${tilePos.x}:${tilePos.y}`;
    const url = getTileUrlForCoords(layer, x, y, z);

    const img = await loadTileImage(url);
    if (img) {
      if (!(this as any).tilesImgs[layerId]) {
        (this as any).tilesImgs[layerId] = {};
      }
      (this as any).tilesImgs[layerId][imgKey] = {
        img,
        x: tilePos.x,
        y: tilePos.y,
        opacity: layer?.options?.opacity ?? 1,
        tileSize
      };
    } else {
      console.warn(`[BigImage] Failed to load tile at (${x}, ${y}, z=${z}) from ${url}`);
    }
  }

  // Render tiles safely onto the canvas
  _renderTiles() {
    const ctx = (this as any).ctx as CanvasRenderingContext2D;
    const tilesImgs = (this as any).tilesImgs;
    if (!tilesImgs) return;

    Object.values(tilesImgs).forEach((layerTiles: any) => {
      if (!layerTiles) return;
      Object.values(layerTiles).forEach((tile: any) => {
        if (tile && isImageDrawable(tile.img)) {
          ctx.globalAlpha = tile.opacity ?? 1;
          try {
            ctx.drawImage(tile.img, tile.x, tile.y, tile.tileSize, tile.tileSize);
          } catch (e) {
            console.warn('[BigImage] Skipping unrenderable tile:', e);
          }
        }
      });
    });
    ctx.globalAlpha = 1;
  }

  async _renderToCanvas() {
    const ctx = (this as any).ctx as CanvasRenderingContext2D;
    // 1. Natural ocean blue background in case of sub-pixel edges
    ctx.fillStyle = '#aad3df';
    ctx.fillRect(0, 0, 1024, 768);

    // 2. Base OpenStreetMap tiles (terrain, landmasses, country borders, labels)
    this._renderTiles();

    // 3. Trade partner polygons & pattern fills
    this._renderPaths();

    // 4. Markers and circles
    (this as any)._renderMarkers?.();
    (this as any)._renderCircles?.();

    // 5. Draw top title header banner onto exported canvas
    this._renderTitleHeader(ctx);

    // 6. Draw trade pattern legend onto exported canvas
    this._renderLegend(ctx);
  }

  // Draw elegant top header title banner onto exported canvas
  _renderTitleHeader(ctx: CanvasRenderingContext2D) {
    const category = (this as any).categoryTitle || (this as any).options?.categoryTitle || 'California Trade';
    const year = (this as any).activeYear || (this as any).options?.activeYear || '';
    const headerText = year ? `${category} (${year})` : category;

    ctx.save();
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    const textMetrics = ctx.measureText(headerText);
    const bannerW = Math.max(textMetrics.width + 40, 240);
    const bannerH = 34;
    const bannerX = (1024 - bannerW) / 2;
    const bannerY = 16;
    const r = 17;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(bannerX, bannerY, bannerW, bannerH, r);
    } else {
      ctx.rect(bannerX, bannerY, bannerW, bannerH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headerText, 1024 / 2, bannerY + bannerH / 2);
    ctx.restore();
  }

  // Draw clean trade pattern legend onto canvas export reflecting the exact active category
  _renderLegend(ctx: CanvasRenderingContext2D) {
    const category = (this as any).categoryTitle || (this as any).options?.categoryTitle || 'Trade';
    // Compact box positioned cleanly in the South Pacific Ocean (x: 16-200, y: 624-752)
    // leaving >90px of open water before South America (Chile starts around x: 295+)
    const boxX = 16;
    const boxY = 624;
    const boxW = 184;
    const boxH = 128;
    const r = 6;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(boxX, boxY, boxW, boxH, r);
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    // Header Title
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(category, boxX + 10, boxY + 10);

    ctx.fillStyle = '#64748b';
    ctx.font = '8.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('Trade Pattern Legend', boxX + 10, boxY + 24);

    const items = [
      {
        type: 'stripes',
        label: 'Imports',
        stroke: '#ea580c'
      },
      {
        type: 'dots',
        label: 'Exports',
        stroke: '#059669'
      },
      {
        type: 'both',
        label: 'Both (Imports & Exports)',
        stroke: '#059669'
      },
      {
        type: 'cali',
        label: 'California (Trade Hub)',
        fill: '#ca8a04',
        stroke: '#854d0e'
      }
    ];

    let itemY = boxY + 38;
    const swSize = 16;
    const swRadius = 3;

    items.forEach(item => {
      const swX = boxX + 10;
      const swY = itemY;

      ctx.save();
      if (item.type === 'cali') {
        ctx.fillStyle = item.fill!;
        ctx.beginPath();
        if (typeof (ctx as any).roundRect === 'function') {
          (ctx as any).roundRect(swX, swY, swSize, swSize, swRadius);
        } else {
          ctx.rect(swX, swY, swSize, swSize);
        }
        ctx.fill();
      } else {
        const pat = getCanvasPattern(ctx, item.type as any, '#ea580c', '#059669');
        ctx.fillStyle = pat;
        ctx.beginPath();
        if (typeof (ctx as any).roundRect === 'function') {
          (ctx as any).roundRect(swX, swY, swSize, swSize, swRadius);
        } else {
          ctx.rect(swX, swY, swSize, swSize);
        }
        ctx.fill();
      }
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 9.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, swX + swSize + 6, swY + swSize / 2);

      itemY += 21;
    });

    ctx.restore();
  }

  // Await blob generation and download completion before resolving
  _downloadCanvas(): Promise<void> {
    return new Promise<void>((resolve) => {
      const selectedFormat = (this as any)._formatSelect?.value?.toLowerCase();
      const format = selectedFormat === 'png' ? 'png' : 'jpeg';
      const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
      const quality = 0.95;

      const triggerDownload = (downloadUrl: string, fileName: string) => {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = downloadUrl;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (link.parentNode) {
            link.parentNode.removeChild(link);
          }
        }, 500);
      };

      const rawFileName = (this as any).options.fileName || 'Map-Visualization';
      const sanitized = rawFileName.replace(/\.(jpeg|jpg|png|webp)$/i, '');
      const ext = format === 'jpeg' ? 'jpeg' : format;
      const fullFileName = `${sanitized}.${ext}`;

      (this as any).canvas.toBlob((blob: Blob | null) => {
        let downloadUrl = '';
        if (blob) {
          if (activeBlobUrl) {
            URL.revokeObjectURL(activeBlobUrl);
          }
          activeBlobUrl = URL.createObjectURL(blob);
          downloadUrl = activeBlobUrl;
        } else {
          try {
            downloadUrl = (this as any).canvas.toDataURL(mimeType, quality);
          } catch (e) {
            console.error('Failed to generate canvas image:', e);
            resolve();
            return;
          }
        }

        const isIframe = typeof window !== 'undefined' && window.self !== window.top;

        if (isIframe && typeof window !== 'undefined' && window.parent) {
          try {
            let dataUrl = '';
            try {
              dataUrl = (this as any).canvas.toDataURL(mimeType, quality);
            } catch (e) {
              dataUrl = downloadUrl;
            }
            window.parent.postMessage({
              type: 'MAP_EXPORT_DOWNLOAD',
              action: 'download',
              fileName: fullFileName,
              dataUrl,
              format
            }, '*');
          } catch (e) {
            // ignore postMessage error
          }
        }

        triggerDownload(downloadUrl, fullFileName);
        resolve();
      }, mimeType, quality);
    });
  }

  // Promise-based full-world uncropped generation and download
  async _generateAndDownloadImage(scale: number): Promise<void> {
    (this as any).tilesImgs = {};
    (this as any).markers = {};
    (this as any).paths = {};
    (this as any).circles = {};

    const exportZoom = 2;
    (this as any).zoom = exportZoom;

    const baseWidth = 1024;
    const baseHeight = 768;
    const actualScale = Math.max(1, scale || 1);

    (this as any).bounds = new Bounds(
      new Point(0, 0),
      new Point(baseWidth, baseHeight)
    );

    const canvas = document.createElement('canvas');
    canvas.width = baseWidth * actualScale;
    canvas.height = baseHeight * actualScale;
    (this as any).canvas = canvas;
    const ctx = canvas.getContext('2d');
    (this as any).ctx = ctx;

    if (actualScale > 1 && ctx) {
      ctx.scale(actualScale, actualScale);
    }

    await (this as any)._processLayers();
    await this._renderToCanvas();

    await this._downloadCanvas();
  }
}
