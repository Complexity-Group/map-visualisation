/**
 * Data Service: Asynchronous Spreadsheet Parsing & GeoJSON Pipeline
 */

import * as XLSX from 'xlsx';
import { SheetColumnData, type TradesData } from '../types/trades';

// In-memory cache for processed GeoJSON databases to avoid re-fetching & re-processing across tab switches
let cachedGeoData: { countriesJson: any; statesJson: any } | null = null;

/**
 * Downloads and parses XLSX workbooks from the given Google Sheets URL or local asset path.
 */
export async function parseSheetColumns(
  assetPath: string = 'https://raw.githubusercontent.com/Complexity-Group/visualisation-map/main/public/data/data.xlsx'
): Promise<TradesData> {
  const response = await fetch(assetPath);
  if (!response.ok) {
    throw new Error(`HTTP error fetching ${assetPath}: ${response.status} ${response.statusText}`);
  }

  const arrayBuffer: ArrayBuffer = await response.arrayBuffer();

  const workbook: XLSX.WorkBook = XLSX.read(arrayBuffer, {
    type: 'array',
    cellDates: true,
  });

  const parseSheet = (sheetName: string): SheetColumnData[] => {
    const sheet: XLSX.WorkSheet | undefined = workbook.Sheets[sheetName];
    if (!sheet || !sheet['!ref']) {
      return [];
    }

    const range = XLSX.utils.decode_range(sheet['!ref']);
    const result: SheetColumnData[] = [];

    for (let C = range.s.c; C <= range.e.c; ++C) {
      const col = new SheetColumnData();

      const headerAddress = XLSX.utils.encode_cell({ r: range.s.r, c: C });
      const headerCell = sheet[headerAddress];

      if (headerCell !== undefined && headerCell.v !== undefined) {
        const yearValue = Number(headerCell.v);
        col.year = !Number.isNaN(yearValue) ? yearValue : undefined;
      }

      const countryList: string[] = [];
      for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = sheet[cellAddress];

        if (cell !== undefined && cell.v !== undefined && cell.v !== null) {
          const value = String(cell.v).trim();
          if (value.length > 0) {
            countryList.push(value);
          }
        }
      }

      col.countries = countryList.length > 0 ? countryList : undefined;
      if (col.year) {
        result.push(col);
      }
    }
    return result;
  };

  return {
    imports: parseSheet('Imports'),
    exports: parseSheet('Exports')
  };
}

/**
 * Loads and processes World Countries and US States GeoJSON data.
 * Applies historical and cartographic corrections (Crimea, French overseas departments, Gibraltar, Antarctica exclusion).
 * Results are cached in-memory so subsequent tab switches are instantaneous.
 */
export async function loadAndProcessGeoData(): Promise<{ countriesJson: any; statesJson: any }> {
  if (cachedGeoData) {
    return cachedGeoData;
  }

  const [countriesJson, statesJson] = await Promise.all([
    fetch('https://raw.githubusercontent.com/Complexity-Group/visualisation-map/main/public/data/countries.geojson').then(res => res.json()),
    fetch('https://raw.githubusercontent.com/Complexity-Group/visualisation-map/main/public/data/us-states.geojson').then(res => res.json())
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

  // Extract French Overseas Territories as standalone GeoJSON features
  const fra = countriesJson.features.find((f: any) => f.properties.ISO_A3 === 'FRA');
  if (fra && fra.geometry.type === 'MultiPolygon') {
    const extractPolygons = (parentFeature: any, polyIndices: number[], newName: string) => {
      const newCoords: any[] = [];
      const sortedIndices = [...polyIndices].sort((a, b) => b - a);
      sortedIndices.forEach(idx => {
        if (idx < parentFeature.geometry.coordinates.length) {
          newCoords.unshift(parentFeature.geometry.coordinates[idx]);
          parentFeature.geometry.coordinates.splice(idx, 1);
        }
      });

      return {
        type: 'Feature' as const,
        properties: {
          ...parentFeature.properties,
          NAME: newName,
          NAME_LONG: newName,
          ADMIN: newName,
          ISO_A3: newName.substring(0, 3).toUpperCase()
        },
        geometry: {
          type: 'MultiPolygon' as const,
          coordinates: newCoords
        }
      };
    };

    // Extract sub-polygons in descending order:
    countriesJson.features.push(extractPolygons(fra, [5, 6, 7], 'Guadeloupe'));
    countriesJson.features.push(extractPolygons(fra, [4], 'Martinique'));
    countriesJson.features.push(extractPolygons(fra, [3], 'Mayotte'));
    countriesJson.features.push(extractPolygons(fra, [2], 'Reunion'));
    countriesJson.features.push(extractPolygons(fra, [1], 'French Guiana'));
  }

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
