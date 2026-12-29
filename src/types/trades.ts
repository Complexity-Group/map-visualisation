/**
 * Trades and Geospatial Type Definitions
 */

export class SheetColumnData {
  year: number | undefined;
  countries: string[] | undefined;
}

export interface TradesData {
  imports: SheetColumnData[];
  exports: SheetColumnData[];
  isSavedCopy: boolean;
}

export interface TradePartner {
  name: string;
  isImport: boolean;
  isExport: boolean;
  isOnMap: boolean;
}

export interface GeoFeatureResolution {
  type: 'country' | 'state';
  feature: any;
}

/** A dataset lives in a Google Sheet, with a copy in this repository in case the sheet cannot be reached. */
export interface DataSource {
  sheetId: string;
  savedCopy: string;
}

export interface Dataset {
  id: string;
  title: string;
  source: DataSource;
}
