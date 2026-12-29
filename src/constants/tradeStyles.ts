/** Colors of the map, its legend, and the saved image. Green is left for actions elsewhere on the site. */

export type Role = 'imports' | 'exports' | 'both';

export const COLORS: Record<Role, string> = {
  imports: '#c8590f',
  exports: '#2272b4',
  both: '#8a2f86'
};

export const CALIFORNIA = { fill: '#ca8a04', stroke: '#854d0e' };

export const ROLE_NAMES: Record<Role, string> = {
  imports: 'Imports',
  exports: 'Exports',
  both: 'Imports and exports'
};
