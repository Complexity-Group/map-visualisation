/**
 * Works out, for every year at once, who the partners are, where they are drawn, and what changed.
 */

import type { Role } from '../constants/tradeStyles';
import type { GeoFeatureResolution, TradePartner, TradesData, YearOfTrade } from '../types/trades';

type FindAreas = (name: string) => GeoFeatureResolution[];

const roleOf = (isImport: boolean, isExport: boolean): Role => (isImport && isExport ? 'both' : isImport ? 'imports' : 'exports');

/**
 * A partner counts as new only if no part of its area was a partner the year before, so a change of
 * spelling or the end of the Soviet Union does not look like new trade.
 */
export const buildHistory = (data: TradesData, findAreas: FindAreas, bordersLoaded: boolean): YearOfTrade[] => {
  const years = Array.from(new Set([...data.imports.keys(), ...data.exports.keys()])).sort((a, b) => a - b);
  const nothing: ReadonlySet<string> = new Set();
  let before = new Map<unknown, Role>();
  let namesBefore: Array<[string, unknown[]]> = [];

  return years.map((year, index) => {
    const imports = data.imports.get(year) ?? nothing;
    const exports = data.exports.get(year) ?? nothing;
    const places: YearOfTrade['places'] = new Map();
    const roles = new Map<unknown, Role>();
    const names: Array<[string, unknown[]]> = [];

    const partners = Array.from(new Set([...imports, ...exports]))
      .sort((a, b) => a.localeCompare(b))
      .map((name): TradePartner => {
        const isImport = imports.has(name);
        const isExport = exports.has(name);
        const areas = findAreas(name).map(area => area.feature);
        areas.forEach(area => {
          const place = places.get(area) ?? { names: [], isImport: false, isExport: false };
          place.names.push(name);
          place.isImport ||= isImport;
          place.isExport ||= isExport;
          places.set(area, place);
        });
        const keys = areas.length ? areas : [name];
        if (!areas.length) roles.set(name, roleOf(isImport, isExport));
        names.push([name, keys]);
        return { name, isImport, isExport, isOnMap: !bordersLoaded || areas.length > 0 };
      });
    places.forEach((place, area) => roles.set(area, roleOf(place.isImport, place.isExport)));

    const notIn = (list: Array<[string, unknown[]]>, others: Map<unknown, Role>) =>
      list.filter(([, keys]) => !keys.some(key => others.has(key)));
    const added = index === 0 ? [] : notIn(names, before);
    const ended = index === 0 ? [] : notIn(namesBefore, roles);
    const turned = index === 0 ? 0 : Array.from(roles).filter(([key, role]) => before.has(key) && before.get(key) !== role).length;

    const result: YearOfTrade = {
      year,
      partners,
      places,
      importsCount: imports.size,
      exportsCount: exports.size,
      added: added.map(([name]) => name),
      addedPlaces: new Set(added.flatMap(([, keys]) => keys)),
      ended: ended.map(([name]) => name),
      turned,
      hasChange: index === 0 || added.length + ended.length + turned > 0
    };
    before = roles;
    namesBefore = names;
    return result;
  });
};

/** Joins years into spans, such as "1848 to 1914, 1946". */
const spans = (history: YearOfTrade[], isMatch: (entry: YearOfTrade) => boolean): string => {
  const found: Array<[number, number]> = [];
  let isOpen = false;
  history.forEach(entry => {
    const matches = isMatch(entry);
    if (matches && isOpen) found[found.length - 1][1] = entry.year;
    else if (matches) found.push([entry.year, entry.year]);
    isOpen = matches;
  });
  return found.map(([from, to]) => (from === to ? `${from}` : `${from} to ${to}`)).join(', ');
};

export const placeHistory = (history: YearOfTrade[], area: unknown) => ({
  imports: spans(history, entry => Boolean(entry.places.get(area)?.isImport)),
  exports: spans(history, entry => Boolean(entry.places.get(area)?.isExport))
});
