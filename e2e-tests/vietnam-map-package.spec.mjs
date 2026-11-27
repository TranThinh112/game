import { expect, test } from '@playwright/test';

test('Vietnam map package loads its UI code and every declared audio asset', async ({ page }) => {
  await page.goto('/');

  const result = await page.evaluate(async () => {
    const map = window.ACTIVE_MAP;
    const requiredScripts = [map.entry.dataModule, ...map.entry.scripts];
    const requiredStyles = map.entry.styles;
    const loadedScripts = [...document.scripts].map((script) => new URL(script.src).pathname);
    const loadedStyles = [...document.styleSheets].map((sheet) => {
      try {
        return new URL(sheet.href).pathname;
      } catch {
        return '';
      }
    });
    const [mapUiResponse, provinceResponse, battleResponse, legacyProvinceResponse, legacyBattleResponse] = await Promise.all([
      fetch(map.entry.markup),
      fetch(map.assets.provinceMusic),
      fetch(map.assets.backgroundMusic),
      fetch('/province-music.json'),
      fetch('/background-music.json')
    ]);
    const [mapUiHtml, provinceSongs, battleTracks, legacyProvinceSongs, legacyBattleTracks] = await Promise.all([
      mapUiResponse.text(),
      provinceResponse.json(),
      battleResponse.json(),
      legacyProvinceResponse.json(),
      legacyBattleResponse.json()
    ]);
    const assetUrls = [
      ...provinceSongs.map((song) => song.localAudioUrl).filter(Boolean),
      ...battleTracks.map((track) => `${map.assets.audioRoot}/background/${encodeURIComponent(track)}`)
    ];
    const assetStatuses = await Promise.all(assetUrls.map(async (url) => ({
      url,
      status: (await fetch(url, { method: 'HEAD' })).status
    })));
    const legacySampleUrl = provinceSongs[0].localAudioUrl.replace(map.assets.audioRoot, '/music');
    const legacySampleStatus = (await fetch(legacySampleUrl, { method: 'HEAD' })).status;

    return {
      map,
      hasBattleUi: Boolean(document.getElementById('app') && document.getElementById('battle-canvas')),
      extractedUi: {
        status: mapUiResponse.status,
        hasBattleRoot: mapUiHtml.includes('id="app"'),
        hasBattleCanvas: mapUiHtml.includes('id="battle-canvas"')
      },
      mapData: {
        provinces: INITIAL_PROVINCES.length,
        polygonTerritories: Object.keys(VN_PROVINCE_POLYGONS).length,
        adjacencyTerritories: Object.keys(VN_ADJACENCY).length,
        neighborCountries: NEIGHBOR_COUNTRIES.length,
        islandDots: FIXED_ISLAND_DOTS.length,
        cultureEntries: Object.keys(PROVINCE_CULTURE).length,
        hasHanoi: INITIAL_PROVINCES.some((province) => province.id === 'ha_noi'),
        hasHoangSa: FIXED_ISLAND_DOTS.some((dot) => dot.name.includes('Hoang Sa'))
      },
      loadedScripts,
      loadedStyles,
      provinceCount: provinceSongs.length,
      battleCount: battleTracks.length,
      legacyProvinceCount: legacyProvinceSongs.length,
      legacyBattleCount: legacyBattleTracks.length,
      assetStatuses,
      legacySampleStatus,
      requiredScripts,
      requiredStyles
    };
  });

  expect(result.map.id).toBe('vietnam-63');
  expect(result.hasBattleUi).toBe(true);
  expect(result.extractedUi).toEqual({
    status: 200,
    hasBattleRoot: true,
    hasBattleCanvas: true
  });
  expect(result.mapData).toEqual({
    provinces: 63,
    polygonTerritories: 63,
    adjacencyTerritories: 63,
    neighborCountries: 5,
    islandDots: 18,
    cultureEntries: 63,
    hasHanoi: true,
    hasHoangSa: true
  });
  expect(result.loadedScripts).toEqual(expect.arrayContaining(result.requiredScripts));
  expect(result.loadedStyles).toEqual(expect.arrayContaining(result.requiredStyles));
  expect(result.provinceCount).toBe(56);
  expect(result.battleCount).toBe(8);
  expect(result.legacyProvinceCount).toBe(result.provinceCount);
  expect(result.legacyBattleCount).toBe(result.battleCount);
  expect(result.assetStatuses.every((asset) => asset.status === 200)).toBe(true);
  expect(result.legacySampleStatus).toBe(200);
});
