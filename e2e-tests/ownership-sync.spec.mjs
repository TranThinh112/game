import { test, expect } from '@playwright/test';

async function openBattle(page) {
  await page.goto('/#/battle', { waitUntil: 'networkidle' });
  await page.waitForFunction(() =>
    typeof handleAction === 'function' &&
    typeof onProvinceConquered === 'function' &&
    typeof resetNewMatch === 'function' &&
    Array.isArray(provinces)
  );
  await page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'battle';
    window.isPreparationPhase = false;
  });
}

test('broadcasts conquest ownership before the next client resolves a frontline route', async ({ page }) => {
  const peer = await page.context().newPage();
  try {
    await Promise.all([openBattle(page), openBattle(peer)]);

    await page.evaluate(() => {
      const hcm = provinceByPlate('51');
      const vungTau = provinceByPlate('72');
      onProvinceConquered(hcm, vungTau, 'E2E-SYNC');
    });

    await peer.waitForFunction(() => {
      const hcm = provinceByPlate('51');
      const vungTau = provinceByPlate('72');
      return hcm?.ownerId === vungTau?.id && hcm?.color === vungTau?.color;
    });

    const synced = await peer.evaluate(() => {
      const hcm = provinceByPlate('51');
      const target = provinceByPlate('70');
      const source = provinceByPlate('72');
      return {
        hcmOwnerId: hcm.ownerId,
        hcmEmpireId: getEmpireId(hcm),
        routeSource: getFrontlineRoute(source, target).launchSource?.id || null,
        targetAdjacentToHcm: areProvincesAdjacent(hcm, target)
      };
    });

    const attackLogs = await peer.evaluate(() => {
      const before = matchWarHistory.length;
      handleAction({
        userId: 'ownership-sync-72-70',
        user: 'Ownership Sync',
        comment: '72 - 70',
        type: 'comment'
      });
      return matchWarHistory.slice(before).map(entry => entry.text);
    });

    await peer.waitForFunction(() => marchLines.some(line =>
      line.srcProv?.id === 'tp_hcm' && line.tgtProv?.id === 'tay_ninh'
    ));

    expect(synced).toEqual({
      hcmOwnerId: 'ba_ria_vung_tau',
      hcmEmpireId: 'ba_ria_vung_tau',
      routeSource: 'tp_hcm',
      targetAdjacentToHcm: true
    });
    expect(attackLogs.some(text => text.includes('Phe 72 điều quân từ TP. HCM tiến công [Tây Ninh]'))).toBe(true);
    expect(attackLogs.some(text => text.includes('không nằm trong phạm vi'))).toBe(false);
  } finally {
    await peer.close();
  }
});
