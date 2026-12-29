/** Key moments shown below the timeline. `end` is for events that lasted more than one year. */
export interface Moment {
  year: number;
  end?: number;
  title: string;
}

export const MOMENTS: Moment[] = [
  { year: 1769, title: 'The first Spanish mission in California is founded' },
  { year: 1821, title: 'Mexico, including California, becomes independent from Spain' },
  { year: 1848, end: 1855, title: 'The Gold Rush, 1848 to 1855' },
  { year: 1869, title: 'The transcontinental railroad is completed' },
  { year: 1914, title: 'The Panama Canal opens, and World War I begins' },
  { year: 1915, end: 1918, title: 'World War I, 1914 to 1918' },
  { year: 1939, end: 1945, title: 'World War II, 1939 to 1945' },
  { year: 1973, title: 'An oil embargo raises the price of oil' },
  { year: 1994, title: 'The North American Free Trade Agreement takes effect' }
];

/** Years with a button below the timeline. */
export const MOMENT_YEARS = MOMENTS.map(m => m.year).filter(year => year !== 1915);

export const momentIn = (year: number): Moment | undefined =>
  MOMENTS.find(m => year >= m.year && year <= (m.end ?? m.year));

/** From this year the data come from a more detailed source, so the number of partners jumps. */
export const NEW_SOURCE_YEAR = 1989;
