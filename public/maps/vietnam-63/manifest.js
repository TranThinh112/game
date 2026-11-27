// This is the only map-specific runtime configuration shared services may read.
window.ACTIVE_MAP = Object.freeze({
  id: "vietnam-63",
  version: 1,
  packageRoot: "/maps/vietnam-63",
  entry: Object.freeze({
    markup: "/maps/vietnam-63/ui.html",
    styles: Object.freeze([
      "/maps/vietnam-63/ui.css",
      "/maps/vietnam-63/pentest.css",
      "/maps/vietnam-63/overrides.css"
    ]),
    dataModule: "/maps/vietnam-63/map-data.js",
    scripts: Object.freeze([
      "/maps/vietnam-63/game.js",
      "/maps/vietnam-63/pentest.js",
      "/maps/vietnam-63/finish.js",
      "/maps/vietnam-63/ui.js"
    ])
  }),
  assets: Object.freeze({
    audioRoot: "/maps/vietnam-63/audio",
    backgroundMusic: "/maps/vietnam-63/data/background-music.json",
    provinceMusic: "/maps/vietnam-63/data/province-music.json"
  })
});
