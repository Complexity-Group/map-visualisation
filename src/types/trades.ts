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
}

export interface TradePartner {
  name: string;
  isImport: boolean;
  isExport: boolean;
}

export interface GeoFeatureResolution {
  type: 'country' | 'state';
  feature: any;
}
