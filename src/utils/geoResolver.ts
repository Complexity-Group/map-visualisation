/**
 * Geopolitical Entity Resolution and Fuzzy Matching Engine
 */

import {
  geoCoordinates,
  US_STATE_CODES,
  US_STATE_ALIASES,
  US_STATE_COORDINATES,
  tradePartnerToGeoJson
} from '../constants/geoData';
import type { GeoFeatureResolution } from '../types/trades';

/**
 * Levenshtein edit distance for fault-tolerant fuzzy spelling matching
 */
export const levenshteinDistance = (a: string, b: string): number => {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
};

/**
 * Robust Matcher for US State Names across all naming formats, misspellings, and abbreviations
 */
export const matchToStateName = (
  candidate: string,
  hasExplicitUsContext: boolean,
  usStatesFeatures: any[]
): string | null => {
  if (!candidate || !usStatesFeatures || usStatesFeatures.length === 0) return null;
  const raw = candidate.trim().toLowerCase();
  if (!raw) return null;

  // 1. Direct state name match against loaded GeoJSON features
  for (const f of usStatesFeatures) {
    const name = f.properties.name;
    if (raw === name.toLowerCase()) {
      // Disambiguation: Standalone 'Georgia' without explicit US indicator defaults to sovereign country Georgia
      if (name.toLowerCase() === 'georgia' && !hasExplicitUsContext) {
        return null;
      }
      return name;
    }
  }

  // 2. 2-Letter state abbreviation (active when explicit US prefix/suffix exists or code length is 2)
  if (hasExplicitUsContext && raw.length === 2 && US_STATE_CODES[raw]) {
    return US_STATE_CODES[raw];
  }

  // 3. Known historical aliases, port cities, and common misspellings
  if (US_STATE_ALIASES[raw]) {
    const matched = US_STATE_ALIASES[raw];
    if (matched.toLowerCase() === 'georgia' && !hasExplicitUsContext) {
      return null;
    }
    return matched;
  }

  // 4. Strip administrative prefixes & suffixes (e.g. 'State of Washington' -> 'Washington')
  const stripped = raw
    .replace(/^(?:state\s+of|commonwealth\s+of|territory\s+of)\s+/i, '')
    .replace(/\bterritory\b/g, '')
    .replace(/\bstate\b/g, '')
    .replace(/\bcommonwealth\b/g, '')
    .replace(/\b(bay|colony|district)\b/g, '')
    .trim();

  if (stripped && stripped !== raw) {
    const match = matchToStateName(stripped, hasExplicitUsContext, usStatesFeatures);
    if (match) return match;
  }

  // 5. Fault-tolerant fuzzy matching against all US state features
  let bestMatch: string | null = null;
  let minDistance = 999;
  for (const f of usStatesFeatures) {
    const target = (f.properties.name || '').toLowerCase();
    const maxAllowed = target.length >= 8 ? 2 : (target.length >= 5 ? 1 : 0);
    const dist = levenshteinDistance(raw, target);
    if (dist <= maxAllowed && dist < minDistance) {
      minDistance = dist;
      bestMatch = f.properties.name;
    }
  }

  if (bestMatch) {
    if (bestMatch.toLowerCase() === 'georgia' && !hasExplicitUsContext) {
      return null;
    }
    return bestMatch;
  }

  return null;
};

/**
 * Resolves a trade partner name to its corresponding GeoJSON feature (country or US state).
 */
export const resolveGeoJsonFeature = (
  partnerName: string,
  worldGeoJson: any,
  usStatesGeoJson: any,
  cache: Map<string, GeoFeatureResolution | null>
): GeoFeatureResolution | null => {
  if (!partnerName) return null;
  if (!worldGeoJson || !usStatesGeoJson) return null;

  if (cache.has(partnerName)) {
    return cache.get(partnerName) || null;
  }

  const cleanName = partnerName.trim();
  const lowerName = cleanName.toLowerCase().replace(/\s+/g, ' ');

  // Direct manual overrides for international territories/colonies
  const manual = tradePartnerToGeoJson[lowerName];
  if (manual) {
    if (manual.type === 'state') {
      const feat = usStatesGeoJson.features.find((f: any) => f.properties.name.toLowerCase() === manual.name.toLowerCase());
      if (feat) {
        const res: GeoFeatureResolution = { type: 'state', feature: feat };
        cache.set(partnerName, res);
        return res;
      }
    } else {
      const feat = worldGeoJson.features.find((f: any) =>
        (f.properties.NAME || '').toLowerCase() === manual.name.toLowerCase() ||
        (f.properties.NAME_LONG || '').toLowerCase() === manual.name.toLowerCase() ||
        (f.properties.ADMIN || '').toLowerCase() === manual.name.toLowerCase()
      );
      if (feat) {
        const res: GeoFeatureResolution = { type: 'country', feature: feat };
        cache.set(partnerName, res);
        return res;
      }
    }
  }

  // Normalize dashes, spaces, and punctuation
  const normalized = cleanName
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/\s+/g, ' ');

  const lower = normalized.toLowerCase();

  // US overseas territories mapped to country polygons in countries.geojson
  if (lower.includes('american samoa')) {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'American Samoa');
    if (feat) {
      const res: GeoFeatureResolution = { type: 'country', feature: feat };
      cache.set(partnerName, res);
      return res;
    }
  }
  if (lower.includes('guam')) {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'Guam');
    if (feat) {
      const res: GeoFeatureResolution = { type: 'country', feature: feat };
      cache.set(partnerName, res);
      return res;
    }
  }
  if (lower.includes('northern mariana') || lower.includes('mariana islands')) {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'Northern Mariana Islands');
    if (feat) {
      const res: GeoFeatureResolution = { type: 'country', feature: feat };
      cache.set(partnerName, res);
      return res;
    }
  }
  if (lower === 'united states - samoa') {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'Samoa');
    if (feat) {
      const res: GeoFeatureResolution = { type: 'country', feature: feat };
      cache.set(partnerName, res);
      return res;
    }
  }

  // Regex patterns to detect US prefixes, suffixes, typos, and formatting variants
  const usPrefixRegex = /^(?:the\s+)?(?:united\s+states?(?:\s+of\s+america)?|united\s+staes|untied\s+states|unites\s+states|u\.?\s*s\.?\s*a?\.?)(?:\s+territory|\s+state|\s+colony)?\s*[-:,/_\s]\s*/i;
  const usSuffixRegex = /\s*[-:,/_\s]\s*(?:(?:the\s+)?(?:united\s+states?(?:\s+of\s+america)?|united\s+staes|untied\s+states|u\.?\s*s\.?\s*a?\.?))$/i;
  const stateOfPrefixRegex = /^(?:state\s+of|commonwealth\s+of|territory\s+of)\s+/i;

  let hasExplicitUsContext = false;
  let candidate = '';

  // Extract candidate state name from parentheses or prefixes/suffixes
  if (normalized.includes('(') && normalized.includes(')')) {
    const inParen = normalized.match(/\(([^)]+)\)/)?.[1]?.trim() || '';
    const outParen = normalized.replace(/\([^)]+\)/g, '').trim();
    if (/^(?:the\s+)?(?:united\s+states?(?:\s+of\s+america)?|united\s+staes|untied\s+states|usa|u\.s\.|us|u\.s\.a\.)$/i.test(inParen)) {
      hasExplicitUsContext = true;
      candidate = outParen;
    } else if (/^(?:the\s+)?(?:united\s+states?(?:\s+of\s+america)?|united\s+staes|untied\s+states|usa|u\.s\.|us|u\.s\.a\.)$/i.test(outParen)) {
      hasExplicitUsContext = true;
      candidate = inParen;
    } else {
      candidate = outParen;
    }
  } else if (usPrefixRegex.test(normalized)) {
    hasExplicitUsContext = true;
    candidate = normalized.replace(usPrefixRegex, '').trim();
  } else if (usSuffixRegex.test(normalized)) {
    hasExplicitUsContext = true;
    candidate = normalized.replace(usSuffixRegex, '').trim();
  } else if (stateOfPrefixRegex.test(normalized)) {
    hasExplicitUsContext = true;
    candidate = normalized.replace(stateOfPrefixRegex, '').trim();
  } else {
    candidate = normalized;
  }

  // Clean trailing/leading delimiters and parentheses
  candidate = candidate.replace(/^[-:,/_\s()]+|[-:,/_\s()]+$/g, '').trim();

  // Try matching candidate as a US State
  const stateMatch = matchToStateName(candidate, hasExplicitUsContext, usStatesGeoJson.features);
  if (stateMatch) {
    const feature = usStatesGeoJson.features.find((f: any) => f.properties.name === stateMatch);
    if (feature) {
      const res: GeoFeatureResolution = { type: 'state', feature };
      cache.set(partnerName, res);
      return res;
    }
  }

  // Check if string represents the entire United States country
  if (/^(?:the\s+)?(?:united\s+states?(?:\s+of\s+america)?|united\s+staes|untied\s+states|u\.?\s*s\.?\s*a?\.?)$/i.test(normalized)) {
    const usFeature = worldGeoJson.features.find((f: any) => f.properties.NAME === 'United States of America');
    if (usFeature) {
      const res: GeoFeatureResolution = { type: 'country', feature: usFeature };
      cache.set(partnerName, res);
      return res;
    }
  }

  // Fallback to Sovereign World Countries lookup
  let baseName = candidate || cleanName;
  if (baseName.includes('(')) {
    baseName = baseName.split('(')[0].trim();
  }
  if (baseName.includes(',')) {
    baseName = baseName.split(',')[0].trim();
  }
  const query = baseName.toLowerCase();

  // Pass 1: exact matches
  let feature = worldGeoJson.features.find((f: any) => {
    const name = (f.properties.NAME || '').toLowerCase();
    const longName = (f.properties.NAME_LONG || '').toLowerCase();
    const admin = (f.properties.ADMIN || '').toLowerCase();
    return name === query || longName === query || admin === query;
  });

  // Pass 2: substring matches
  if (!feature) {
    feature = worldGeoJson.features.find((f: any) => {
      const name = (f.properties.NAME || '').toLowerCase();
      const longName = (f.properties.NAME_LONG || '').toLowerCase();
      return query.includes(name) ||
             query.includes(longName) ||
             name.includes(query) ||
             longName.includes(query);
    });
  }

  if (feature) {
    const res: GeoFeatureResolution = { type: 'country', feature };
    cache.set(partnerName, res);
    return res;
  }

  cache.set(partnerName, null);
  return null;
};

/**
 * Returns latitude and longitude coordinates for a trade partner
 */
export const getPartnerCoordinates = (
  partnerName: string,
  geoResolution: GeoFeatureResolution | null
): [number, number] | null => {
  if (geoCoordinates[partnerName]) {
    return geoCoordinates[partnerName];
  }
  if (geoResolution && geoResolution.type === 'state') {
    const stateName = geoResolution.feature?.properties?.name;
    if (stateName && US_STATE_COORDINATES[stateName]) {
      return US_STATE_COORDINATES[stateName];
    }
  }
  return null;
};
