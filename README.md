# Dynamic map of California's trade in energy sources and uses from the Spanish missions to the present
A map that utilizes Vue 3, TypeScript, and Rsbuild to visualize California’s historical development of trade partners in energy sources and uses. The tool performs geospatial rendering with Leaflet, dynamically projecting and styling national and subnational boundary polygon layers. Beyond local tabular data parsing, the architecture integrates dynamic, asynchronous fetching of XLSX workbooks directly from Google Sheets endpoints, reactively updating spatial data layers and partner classifications as the spreadsheet is updated. To maintain perceptual legibility in monochromatic and grayscale media, the rendering pipeline generates procedural SVG/Canvas texture shaders: diagonal hatching for import flows, stippling for export flows, and composite checkerboard tessellation for bilateral trade partners.

## Data

The map has two datasets, each in a Google Sheet with the sheets "Imports" and "Exports" (one column per year, one partner per row):

- [Energy Sources](https://docs.google.com/spreadsheets/d/1oJoqz6jeqosqrdmpV-xmdahXt7c33hF3JygEKmF1uNA/)
- [Energy Uses](https://docs.google.com/spreadsheets/d/1rYqMxqs9HRAnR76y_7wgg37UDHAlLTCB7wxeUm1m4uU/)

Changes in the sheets appear on the map when the page is reloaded. If a sheet cannot be reached, the page shows the copy in `public/data`, saved in August 2026, and says so.

The "About the data" panel (`src/components/AboutPanel.vue`) describes the data and lists the sources.

`src/constants/places.ts` says which present-day countries are drawn for former states, colonies, and other spellings. A partner without an area on the map is marked in the list of partners.

## Build and use

`npm ci`, then `npm run build`. The page is built into `docs`, which GitHub Pages serves. All addresses are relative, so the contents of `docs` work in any folder or repository, and inside an `iframe` of any size from about 320 pixels wide.
