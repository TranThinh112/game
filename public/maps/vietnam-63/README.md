# Vietnam 63 Map Package

This folder owns the Vietnam map's UI, map data, and audio. `manifest.js` is the
package contract used by shared services and future map loaders.

- `ui.html`, `ui.css`, `ui.js`: map-specific battle UI.
- `map-data.js`: territories, geometry, adjacency, culture, military zones, and islands.
- `game.js`: current battle implementation for this map; shared engine extraction is a later step.
- `data/`: music catalogs.
- `audio/`: battle and province victory audio.

Keep map-specific names, coordinates, media, and presentation in this folder. Shared
server behaviour belongs outside the package and must use the manifest paths.
