/**
 * Geopolitical Entity Resolution and Fuzzy Matching Engine
 */

import { US_STATE_CODES, US_STATE_ALIASES } from '../constants/geoData';
import { NOT_ON_MAP, PLACES } from '../constants/places';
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
 * Finds the areas to draw for a trade partner: usually one country or US state, and several for
 * a former state such as Yugoslavia. Returns an empty list for a partner that has no area on the map.
 */
export const resolveAreas = (
  partnerName: string,
  worldGeoJson: any,
  usStatesGeoJson: any,
  cache: Map<string, GeoFeatureResolution[]>
): GeoFeatureResolution[] => {
  if (!partnerName || !worldGeoJson || !usStatesGeoJson) return [];

  const cached = cache.get(partnerName);
  if (cached) return cached;

  const key = partnerName.trim().toLowerCase().replace(/[`\u2018\u2019]/g, "'").replace(/\s+/g, ' ');
  let areas: GeoFeatureResolution[] = [];
  if (PLACES[key]) {
    areas = PLACES[key]
      .map(name => worldGeoJson.features.find((f: any) => f.properties.NAME === name))
      .filter(Boolean)
      .map(feature => ({ type: 'country' as const, feature }));
  } else if (!NOT_ON_MAP.has(key)) {
    const area = matchByName(partnerName, worldGeoJson, usStatesGeoJson);
    if (area) areas = [area];
  }
  cache.set(partnerName, areas);
  return areas;
};

/**
 * Matches a name that is not in the tables, allowing for US prefixes and small misspellings of US states.
 */
const matchByName = (
  partnerName: string,
  worldGeoJson: any,
  usStatesGeoJson: any
): GeoFeatureResolution | null => {
  const cleanName = partnerName.trim();

  // Normalize dashes, spaces, and punctuation
  const normalized = cleanName
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/\s+/g, ' ');

  const lower = normalized.toLowerCase();

  // US overseas territories mapped to country polygons in countries.geojson
  if (lower.includes('american samoa')) {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'American Samoa');
    if (feat) {
      return { type: 'country', feature: feat };
    }
  }
  if (lower.includes('guam')) {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'Guam');
    if (feat) {
      return { type: 'country', feature: feat };
    }
  }
  if (lower.includes('northern mariana') || lower.includes('mariana islands')) {
    const feat = worldGeoJson.features.find((f: any) => f.properties.NAME === 'N. Mariana Is.');
    if (feat) {
      return { type: 'country', feature: feat };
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
      return { type: 'state', feature };
    }
  }

  // Check if string represents the entire United States country
  if (/^(?:the\s+)?(?:united\s+states?(?:\s+of\s+america)?|united\s+staes|untied\s+states|u\.?\s*s\.?\s*a?\.?)$/i.test(normalized)) {
    const usFeature = worldGeoJson.features.find((f: any) => f.properties.NAME === 'United States of America');
    if (usFeature) {
      return { type: 'country', feature: usFeature };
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

  // Pass 2: one name contains the other as whole words, so 'French Somaliland' does not match 'Mali'
  if (!feature) {
    const contains = (text: string, part: string) => part !== '' && ` ${text} `.includes(` ${part} `);
    const words = (text: string) => (text || '').toLowerCase().replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
    const wanted = words(query);
    feature = worldGeoJson.features.find((f: any) => {
      const names = [words(f.properties.NAME), words(f.properties.NAME_LONG)];
      return names.some(name => contains(wanted, name) || contains(name, wanted));
    });
  }

  if (feature) {
    return { type: 'country', feature };
  }

  return null;
};
