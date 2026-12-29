/**
 * Trades and Geospatial Type Definitions
 */

/** Names of the partners in each year. */
export type PartnersByYear = Map<number, Set<string>>;

export interface TradesData {
  imports: PartnersByYear;
  exports: PartnersByYear;
  isSavedCopy: boolean;
}

export interface TradePartner {
  name: string;
  isImport: boolean;
  isExport: boolean;
  isOnMap: boolean;
}

/** One area of the map in one year, with the names it has in the data. */
export interface TradePlace {
  names: string[];
  isImport: boolean;
  isExport: boolean;
}

export interface YearOfTrade {
  year: number;
  partners: TradePartner[];
  places: Map<any, TradePlace>;
  importsCount: number;
  exportsCount: number;
  /** Partners that were not there the year before. */
  added: string[];
  addedPlaces: Set<unknown>;
  /** Partners that were there the year before and are gone. */
  ended: string[];
  /** Number of partners that changed among imports, exports, and both. */
  turned: number;
  hasChange: boolean;
}

export interface GeoFeatureResolution {
  type: 'country' | 'state';
  feature: any;
}

/** A dataset lives in a Google Sheet, with a copy in public/data in case the sheet cannot be reached. */
export interface DataSource {
  sheetId: string;
  savedCopy: string;
}

export interface Dataset {
  id: string;
  title: string;
  description: string;
  source: DataSource;
}
