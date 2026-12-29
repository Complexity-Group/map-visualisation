/**
 * Data Service: Asynchronous Spreadsheet Parsing & GeoJSON Pipeline
 */

import type { DataSource, PartnersByYear, TradesData } from '../types/trades';
import { parseCsv } from '../utils/csv';

// In-memory cache for processed GeoJSON databases to avoid re-fetching & re-processing across tab switches
let cachedGeoData: { countriesJson: any; statesJson: any } | null = null;

const loadedTrades = new Map<string, Promise<TradesData>>();

/** A slow connection to Google should not keep the reader waiting when there is a saved copy. */
const SHEET_TIMEOUT = 10000;

/**
 * Loads a dataset from its Google Sheet, or from the saved copy if the sheet cannot be reached.
 * A dataset is loaded once, so changing tabs does not download it again.
 */
export function loadTrades(source: DataSource): Promise<TradesData> {
  let trades = loadedTrades.get(source.sheetId);
  if (!trades) {
    const sheet = `https://docs.google.com/spreadsheets/d/${source.sheetId}/gviz/tq?tqx=out:csv&headers=1&sheet=`;
    trades = loadSheets(name => sheet + name, AbortSignal.timeout?.(SHEET_TIMEOUT))
      .then(data => ({ ...data, isSavedCopy: false }))
      .catch(async (err) => {
        console.warn('Google Sheet not available, using the saved copy:', err);
        return { ...(await loadSheets(name => `${source.savedCopy}-${name}.csv`)), isSavedCopy: true };
      });
    trades.catch(() => loadedTrades.delete(source.sheetId));
    loadedTrades.set(source.sheetId, trades);
  }
  return trades;
}

/** Loads the sheets "Imports" and "Exports" as CSV. */
async function loadSheets(address: (name: string) => string, signal?: AbortSignal) {
  const [imports, exports] = await Promise.all(
    ['Imports', 'Exports'].map(async (name) => {
      const response = await fetch(address(name), { signal });
      if (!response.ok) throw new Error(`HTTP error fetching ${name}: ${response.status}`);
      return response.text();
    })
  );
  // Google answers with the first sheet when a name does not exist, instead of with an error
  if (imports === exports) throw new Error('The sheets "Imports" and "Exports" are the same');
  return { imports: partnersByYear(imports), exports: partnersByYear(exports) };
}

/** Each column holds the year at the top and that year's partners below it. */
function partnersByYear(csv: string): PartnersByYear {
  const [header = [], ...rows] = parseCsv(csv);
  const years: PartnersByYear = new Map();
  header.forEach((cell, column) => {
    const year = Number(cell);
    if (!Number.isInteger(year) || year <= 0) return;
    years.set(year, new Set(rows.map(row => (row[column] ?? '').trim()).filter(Boolean)));
  });
  if (years.size === 0) throw new Error('No years found in the sheet');
  return years;
}

/**
 * Loads and processes World Countries and US States GeoJSON data.
 * Applies historical and cartographic corrections (Crimea, overseas areas, Gibraltar, Antarctica exclusion).
 * Results are cached in-memory so subsequent tab switches are instantaneous.
 */
export async function loadAndProcessGeoData(): Promise<{ countriesJson: any; statesJson: any }> {
  if (cachedGeoData) {
    return cachedGeoData;
  }

  const [countriesJson, statesJson] = await Promise.all([
    loadJson('data/countries.geojson'),
    loadJson('data/us-states.geojson')
  ]);

  // Geopolitical correction: move Crimea polygon from Russia (RUS) to Ukraine (UKR)
  const rus = countriesJson.features.find((f: any) => f.properties.ISO_A3 === 'RUS');
  const ukr = countriesJson.features.find((f: any) => f.properties.ISO_A3 === 'UKR');
  if (rus && ukr) {
    let crimeaPolyIndex = -1;
    rus.geometry.coordinates.forEach((poly: any, idx: number) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const traverse = (c: any) => {
        if (typeof c[0] === 'number') {
          const [x, y] = c;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        } else {
          c.forEach(traverse);
        }
      };
      traverse(poly);
      if (minX >= 32.0 && maxX <= 37.0 && minY >= 44.0 && maxY <= 46.5) {
        crimeaPolyIndex = idx;
      }
    });

    if (crimeaPolyIndex !== -1) {
      const crimeaPoly = rus.geometry.coordinates[crimeaPolyIndex];
      rus.geometry.coordinates.splice(crimeaPolyIndex, 1);
      if (ukr.geometry.type === 'Polygon') {
        ukr.geometry.type = 'MultiPolygon';
        ukr.geometry.coordinates = [ukr.geometry.coordinates, crimeaPoly];
      } else if (ukr.geometry.type === 'MultiPolygon') {
        ukr.geometry.coordinates.push(crimeaPoly);
      }
    }
  }

  // Places that trade records list on their own but that the file keeps inside a country.
  // The file has no ISO code for France and Norway, so countries are found by name.
  const separate = (country: string, name: string, polygons: number[], keepInCountry = false) => {
    const parent = countriesJson.features.find((f: any) => f.properties.NAME === country);
    if (!parent || parent.geometry.type !== 'MultiPolygon') return;
    countriesJson.features.push({
      type: 'Feature' as const,
      properties: { ...parent.properties, NAME: name, NAME_LONG: name, ADMIN: name },
      geometry: { type: 'MultiPolygon' as const, coordinates: polygons.map(i => parent.geometry.coordinates[i]) }
    });
    if (!keepInCountry) {
      parent.geometry.coordinates = parent.geometry.coordinates.filter((_: any, i: number) => !polygons.includes(i));
    }
  };

  // Polygon numbers refer to countries.geojson. Within a country, take the highest numbers first.
  separate('France', 'Guadeloupe', [5, 6, 7]);
  separate('France', 'Martinique', [4]);
  separate('France', 'Mayotte', [3]);
  separate('France', 'Reunion', [2]);
  separate('France', 'French Guiana', [1]);
  separate('Norway', 'Svalbard and Jan Mayen', [22, 23, 24, 25, 26, 27, 28, 29, 30, 31]);
  separate('Spain', 'Canary Islands', [1, 2, 3, 4, 5, 6, 7], true);

  // Add custom standalone feature for Gibraltar south of Spain
  countriesJson.features.push({
    type: 'Feature' as const,
    properties: {
      NAME: 'Gibraltar',
      NAME_LONG: 'Gibraltar',
      ADMIN: 'Gibraltar',
      ISO_A3: 'GIB'
    },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [
        [
          [-5.37, 36.13],
          [-5.37, 36.16],
          [-5.34, 36.16],
          [-5.34, 36.13],
          [-5.37, 36.13]
        ]
      ]
    }
  });

  // Filter out Antarctica to prevent boundary stroke box artifacts
  countriesJson.features = countriesJson.features.filter(
    (f: any) => f.properties.NAME !== 'Antarctica' && f.properties.ISO_A3 !== 'ATA'
  );

  cachedGeoData = { countriesJson, statesJson };
  return cachedGeoData;
}

async function loadJson(address: string): Promise<any> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`HTTP error fetching ${address}: ${response.status}`);
  return response.json();
}
