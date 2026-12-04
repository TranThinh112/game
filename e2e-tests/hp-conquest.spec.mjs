import { test, expect } from '@playwright/test';

const artifactDir = 'e2e-artifacts/hp-conquest';

async function installRuntimeBridge(page) {
  await page.addScriptTag({
    content: `window.__hpQa = {
      get provinces() { return provinces; },
      get units() { return units; },
      sumEmpire(id) { return provinces.filter(p => getEmpireId(p) === id).reduce((sum, p) => sum + (Number(p.hp) || 0), 0); },
      getProvince(id) { return provinces.find(p => p.id === id); }
    };`
  });
}

async function resetCase(page) {
  await page.evaluate(() => resetNewMatch(true));
  await page.waitForTimeout(250);
}

async function capture(page, name) {
  await page.screenshot({ path: `${artifactDir}/${name}`, fullPage: true });
}

async function setBattleState(page) {
  await page.addScriptTag({ content: 'matchHasStarted = true; battlePhase = "battle"; window.isPreparationPhase = false;' });
}

test.beforeEach(async ({ page }) => {
  page.__hpPageErrors = [];
  page.__hpConsoleErrors = [];
  page.on('pageerror', error => page.__hpPageErrors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') page.__hpConsoleErrors.push(message.text()); });
  // The app keeps a WebSocket open, so networkidle can never be reached reliably.
  await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() =>
    typeof resetNewMatch === 'function' &&
    typeof onProvinceConquered === 'function' &&
    Array.isArray(provinces) &&
    provinces.length > 0
  );
  await installRuntimeBridge(page);
});

test.afterEach(async ({ page }, testInfo) => {
  if (page.__hpPageErrors.length || page.__hpConsoleErrors.length) {
    console.log('[HP E2E runtime errors]', JSON.stringify({ test: testInfo.title, pageErrors: page.__hpPageErrors, consoleErrors: page.__hpConsoleErrors }));
  }
});

test('01 - tỉnh thường bị chiếm', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const bp = __hpQa.getProvince('binh_phuoc');
      ld.hp = 500; bp.hp = 1000;
      onProvinceConquered(bp, ld, 'E2E');
      return { ownerId: bp.ownerId, hp: bp.hp, color: bp.color, ldColor: ld.color, total: __hpQa.sumEmpire('lam_dong') };
    });
    expect(result.ownerId).toBe('lam_dong');
    expect(result.hp).toBe(1000);
    expect(result.color).toBe(result.ldColor);
    expect(result.total).toBe(1500);
  } finally { await capture(page, '01-tinh-thuong-bi-chiem.png'); }
});

test('02 - phe chiếm nhiều tỉnh', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const bp = __hpQa.getProvince('binh_phuoc');
      const dn = __hpQa.getProvince('dong_nai');
      ld.hp = 500; bp.hp = 1000; dn.hp = 1200;
      onProvinceConquered(bp, ld, 'E2E'); onProvinceConquered(dn, ld, 'E2E');
      return { bpOwner: bp.ownerId, dnOwner: dn.ownerId, total: __hpQa.sumEmpire('lam_dong') };
    });
    expect(result.bpOwner).toBe('lam_dong');
    expect(result.dnOwner).toBe('lam_dong');
    // Captured provinces reset to their standard 1000 HP, not their pre-capture value.
    expect(result.total).toBe(2500);
  } finally { await capture(page, '02-phe-chiem-nhieu-tinh.png'); }
});

test('03 - mất trụ sở nhưng còn lãnh thổ', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const bp = __hpQa.getProvince('binh_phuoc');
      const hn = __hpQa.getProvince('ha_noi');
      ld.hp = 500; bp.hp = 1000;
      onProvinceConquered(bp, ld, 'E2E'); onProvinceConquered(ld, hn, 'E2E');
      const relocatedEmpireId = getEmpireId(bp);
      return { bpOwner: bp.ownerId, bpName: bp.carriedName, bpPlate: bp.carriedPlate, previousCapitalName: bp.previousCapitalName, originCapitalName: bp.originCapitalName, bpHp: bp.hp, relocatedEmpireId, total: __hpQa.sumEmpire(relocatedEmpireId) };
    });
    expect(result.bpOwner).toBe('binh_phuoc');
    expect(result.bpName).toBe('Lâm Đồng');
    expect(result.bpPlate).toBe('49');
    expect(result.previousCapitalName).toBe('Lâm Đồng');
    expect(result.originCapitalName).toBe('Lâm Đồng');
    expect(result.bpHp).toBe(1000);
    expect(result.relocatedEmpireId).toBe('binh_phuoc');
    expect(result.total).toBe(1000);
  } finally { await capture(page, '03-mat-tru-so-nhung-con-lanh-tho.png'); }
});

test('04 - mất trụ sở cuối cùng, phe bị loại', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const hn = __hpQa.getProvince('ha_noi');
      ld.hp = 500; onProvinceConquered(ld, hn, 'E2E');
      return { ownerId: ld.ownerId, hp: ld.hp, remaining: __hpQa.provinces.filter(p => getEmpireId(p) === 'lam_dong').length, relocated: Boolean(ld.isRelocatedCapital) };
    });
    expect(result.ownerId).toBe('ha_noi');
    expect(result.remaining).toBe(0);
    expect(result.relocated).toBe(false);
    expect(result.hp).toBe(1000);
  } finally { await capture(page, '04-mat-tru-so-cuoi-cung.png'); }
});

test('05 - Hà Nội và TP. HCM bị chiếm', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const hn = __hpQa.getProvince('ha_noi');
      onProvinceConquered(hn, ld, 'E2E');
      const hanoi = { hp: hn.hp, ownerId: hn.ownerId };
      resetNewMatch(true);
      const ld2 = __hpQa.getProvince('lam_dong');
      const hcm = __hpQa.getProvince('tp_hcm');
      onProvinceConquered(hcm, ld2, 'E2E');
      return { hanoi, hcm: { hp: hcm.hp, ownerId: hcm.ownerId }, total: __hpQa.sumEmpire('lam_dong') };
    });
    expect(result.hanoi.hp).toBe(1500);
    expect(result.hcm.hp).toBe(1500);
    expect(result.hanoi.ownerId).toBe('lam_dong');
    expect(result.hcm.ownerId).toBe('lam_dong');
    expect(result.total).toBe(2500);
  } finally { await capture(page, '05-ha-noi-tphcm-bi-chiem.png'); }
});

test('06 - tỉnh thường hồi về 1000 HP', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const hn = __hpQa.getProvince('ha_noi');
      const bp = __hpQa.getProvince('binh_phuoc');
      const dn = __hpQa.getProvince('dong_nai');
      bp.hp = 100; dn.hp = 200;
      onProvinceConquered(bp, hn, 'E2E'); onProvinceConquered(dn, hn, 'E2E');
      return { bp: { hp: bp.hp, ownerId: bp.ownerId, color: bp.color }, dn: { hp: dn.hp, ownerId: dn.ownerId, color: dn.color }, hnColor: hn.color, total: __hpQa.sumEmpire('ha_noi') };
    });
    expect(result.bp.hp).toBe(1000);
    expect(result.dn.hp).toBe(1000);
    expect(result.bp.ownerId).toBe('ha_noi');
    expect(result.dn.ownerId).toBe('ha_noi');
    expect(result.bp.color).toBe(result.hnColor);
    expect(result.dn.color).toBe(result.hnColor);
    expect(result.total).toBe(3500);
  } finally { await capture(page, '06-tinh-thuong-hoi-1000.png'); }
});

test('07 - comment sau khi chiếm tỉnh', async ({ page }) => {
  try {
    await resetCase(page); await setBattleState(page);
    const result = await page.evaluate(() => {
      const bp = __hpQa.getProvince('binh_phuoc');
      bp.ownerId = 'lam_dong'; bp.ownerName = 'Lâm Đồng'; bp.hp = 1000;
      handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'comment' });
      handleAction({ user: 'Viewer E2E', comment: 'Binh Phuoc', provinceId: 'binh_phuoc', type: 'comment' });
      handleAction({ user: 'Viewer E2E', comment: '93', provinceId: 'binh_phuoc', type: 'comment' });
      return { hp: bp.hp, total: __hpQa.sumEmpire('lam_dong'), hasMaxHp: Object.hasOwn(bp, 'maxHp') };
    });
    expect(result.hp).toBe(1150); expect(result.total).toBe(2150); expect(result.hasMaxHp).toBe(false);
  } finally { await capture(page, '07-comment-sau-khi-chiem.png'); }
});

test('08 - quà tặng sau khi chiếm', async ({ page }) => {
  try {
    await resetCase(page); await setBattleState(page);
    const result = await page.evaluate(() => {
      const bp = __hpQa.getProvince('binh_phuoc');
      bp.ownerId = 'lam_dong'; bp.ownerName = 'Lâm Đồng'; bp.hp = 1000;
      const before = __hpQa.units.length;
      handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'gift', giftValue: 1 });
      handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'gift', giftValue: 50 });
      handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'gift', giftValue: 200 });
      const spawned = __hpQa.units.slice(before);
      return { hp: bp.hp, total: __hpQa.sumEmpire('lam_dong'), unitTypes: spawned.map(u => u.type), hasMaxHp: Object.hasOwn(bp, 'maxHp') };
    });
    expect(result.hp).toBe(1550); expect(result.total).toBe(2550);
    expect(result.unitTypes.every(type => type !== 'air' && type !== 'navy')).toBe(true);
    expect(result.hasMaxHp).toBe(false);
  } finally { await capture(page, '08-qua-tang-sau-khi-chiem.png'); }
});

test('09 - HP vượt mức gốc', async ({ page }) => {
  try {
    await resetCase(page); await setBattleState(page);
    const result = await page.evaluate(() => {
      const bp = __hpQa.getProvince('binh_phuoc');
      bp.ownerId = 'lam_dong'; bp.ownerName = 'Lâm Đồng'; bp.hp = 1000;
      for (let i = 0; i < 10; i++) handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'comment' });
      return { hp: bp.hp, top: document.querySelector('#top-provinces-body')?.innerText || '', total: __hpQa.sumEmpire('lam_dong'), hasMaxHp: Object.hasOwn(bp, 'maxHp') };
    });
    expect(result.hp).toBe(1500); expect(result.hp).toBeGreaterThan(1000); expect(result.top).toContain('1500 HP');
    expect(result.total).toBe(2500); expect(result.hasMaxHp).toBe(false);
  } finally { await capture(page, '09-hp-vuot-muc-goc.png'); }
});

test('10 - tỉnh bị bao vây hoàn toàn', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const target = __hpQa.getProvince('binh_phuoc');
      const neighborIds = VN_ADJACENCY[target.id] || [];
      target.ownerId = 'lam_dong'; target.ownerName = 'Lâm Đồng';
      for (const id of neighborIds) { const neighbor = __hpQa.getProvince(id); neighbor.ownerId = 'lam_dong'; neighbor.ownerName = 'Lâm Đồng'; }
      target.hp = 500;
      const first = checkAndHealEnclaves();
      const hpAfterHeal = target.hp;
      target.hp = 1400;
      const second = checkAndHealEnclaves();
      return { neighborCount: neighborIds.length, first, second, isEnclaveSafe: target.isEnclaveSafe, hpAfterHeal, hpAfterHighHp: target.hp, color: target.color, masterColor: __hpQa.getProvince('lam_dong').color };
    });
    expect(result.neighborCount).toBeGreaterThan(0); expect(result.first).toBe(true); expect(result.isEnclaveSafe).toBe(true);
    expect(result.hpAfterHeal).toBe(1000); expect(result.second).toBe(false); expect(result.hpAfterHighHp).toBe(1400); expect(result.color).toBe(result.masterColor);
  } finally { await capture(page, '10-tinh-bi-bao-vay.png'); }
});

test('11 - dời trụ sở nhiều lần ghi đúng nơi vừa rời đi', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const bp = __hpQa.getProvince('binh_phuoc');
      const dn = __hpQa.getProvince('dong_nai');
      const hn = __hpQa.getProvince('ha_noi');
      onProvinceConquered(bp, ld, 'E2E');
      onProvinceConquered(dn, ld, 'E2E');
      ld._lastConqueredTime = 0;
      onProvinceConquered(ld, hn, 'E2E');
      bp._lastConqueredTime = 0;
      onProvinceConquered(bp, hn, 'E2E');
      return {
        name: dn.name,
        carriedName: dn.carriedName,
        previousCapitalName: dn.previousCapitalName,
        originCapitalName: dn.originCapitalName,
        sourceLabel: getRelocatedCapitalSourceName(dn)
      };
    });
    expect(result.name).toBe('Đồng Nai');
    expect(result.carriedName).toBe('Lâm Đồng');
    expect(result.previousCapitalName).toBe('Bình Phước');
    expect(result.originCapitalName).toBe('Lâm Đồng');
    expect(result.sourceLabel).toBe('Bình Phước');
  } finally { await capture(page, '11-doi-tru-so-nhieu-lan.png'); }
});

test('12 - trụ sở quay về tỉnh gốc không còn nhãn dời trụ sở', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const bd = __hpQa.getProvince('binh_duong');
      const dn = __hpQa.getProvince('dong_nai');
      const hn = __hpQa.getProvince('ha_noi');
      onProvinceConquered(dn, bd, 'E2E');
      onProvinceConquered(bd, hn, 'E2E');
      bd._lastConqueredTime = 0;
      onProvinceConquered(bd, dn, 'E2E');
      dn._lastConqueredTime = 0;
      onProvinceConquered(dn, hn, 'E2E');
      const tooltip = document.getElementById('map-tooltip');
      const pos = geoToScreen(bd.center[0], bd.center[1]);
      const rect = canvas.getBoundingClientRect();
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: rect.left + pos.x, clientY: rect.top + pos.y, bubbles: true }));
      return {
        ownerId: bd.ownerId,
        carriedName: bd.carriedName || null,
        carriedPlate: bd.carriedPlate || null,
        isRelocatedCapital: Boolean(bd.isRelocatedCapital),
        originCapitalName: bd.originCapitalName || null,
        originCapitalId: bd.originCapitalId || null,
        previousCapitalName: bd.previousCapitalName || null,
        sourceLabel: getRelocatedCapitalSourceName(bd),
        tooltipText: tooltip?.textContent || '',
        hasReturnLog: matchWarHistory.some(x => x.text.includes('đưa trụ sở trở về [Bình Dương]'))
      };
    });
    expect(result.ownerId).toBe('binh_duong');
    expect(result.carriedName).toBeNull();
    expect(result.carriedPlate).toBeNull();
    expect(result.isRelocatedCapital).toBe(false);
    expect(result.originCapitalName).toBeNull();
    expect(result.originCapitalId).toBeNull();
    expect(result.previousCapitalName).toBeNull();
    expect(result.sourceLabel).toBe('');
    expect(result.tooltipText).toContain('Bình Dương');
    expect(result.tooltipText).toContain('[Độc lập]');
    expect(result.tooltipText).not.toContain('Trụ sở dời từ Bình Dương');
    expect(result.hasReturnLog).toBe(true);
  } finally { await capture(page, '12-tru-so-quay-ve-tinh-goc.png'); }
});

test('13 - reset ván mới xóa toàn bộ metadata dời trụ sở', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const ld = __hpQa.getProvince('lam_dong');
      const bp = __hpQa.getProvince('binh_phuoc');
      const hn = __hpQa.getProvince('ha_noi');
      onProvinceConquered(bp, ld, 'E2E');
      onProvinceConquered(ld, hn, 'E2E');
      const beforeReset = { carriedName: bp.carriedName, isRelocatedCapital: Boolean(bp.isRelocatedCapital) };
      resetNewMatch(true);
      return {
        beforeReset,
        ownerId: bp.ownerId,
        carriedName: bp.carriedName || null,
        carriedPlate: bp.carriedPlate || null,
        isRelocatedCapital: Boolean(bp.isRelocatedCapital),
        originCapitalName: bp.originCapitalName || null,
        originCapitalId: bp.originCapitalId || null,
        previousCapitalName: bp.previousCapitalName || null
      };
    });
    expect(result.beforeReset.carriedName).toBe('Lâm Đồng');
    expect(result.beforeReset.isRelocatedCapital).toBe(true);
    expect(result.ownerId).toBe('binh_phuoc');
    expect(result.carriedName).toBeNull();
    expect(result.carriedPlate).toBeNull();
    expect(result.isRelocatedCapital).toBe(false);
    expect(result.originCapitalName).toBeNull();
    expect(result.originCapitalId).toBeNull();
    expect(result.previousCapitalName).toBeNull();
  } finally { await capture(page, '13-reset-xoa-metadata-doi-tru-so.png'); }
});

test('14 - UI thủ phủ sau ba lần dời hiển thị tên Bình Dương', async ({ page }) => {
  try {
    await resetCase(page);
    const result = await page.evaluate(() => {
      const bd = __hpQa.getProvince('binh_duong');
      const hcm = __hpQa.getProvince('tp_hcm');
      const dn = __hpQa.getProvince('dong_nai');
      const tn = __hpQa.getProvince('tay_ninh');
      const hn = __hpQa.getProvince('ha_noi');
      const clearCooldown = province => { province._lastConqueredTime = 0; };

      onProvinceConquered(hcm, bd, 'E2E');
      clearCooldown(bd); onProvinceConquered(bd, hn, 'E2E');
      clearCooldown(hcm); onProvinceConquered(dn, hcm, 'E2E');
      clearCooldown(hcm); onProvinceConquered(hcm, hn, 'E2E');
      clearCooldown(dn); onProvinceConquered(tn, dn, 'E2E');
      clearCooldown(dn); onProvinceConquered(dn, hn, 'E2E');

      const select = document.createElement('select');
      select.id = 'select-source-prov';
      document.body.appendChild(select);
      updateProvinceDropdownLabels();
      const optionText = [...select.options].find(option => option.value === 'tay_ninh')?.textContent || '';

      const pos = geoToScreen(tn.center[0], tn.center[1]);
      const rect = canvas.getBoundingClientRect();
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: rect.left + pos.x, clientY: rect.top + pos.y, bubbles: true }));
      return {
        displayName: getProvinceDisplayName(tn),
        optionText,
        tooltipText: document.getElementById('map-tooltip')?.textContent || '',
        carriedPlate: tn.carriedPlate,
        previousCapitalName: tn.previousCapitalName
      };
    });
    expect(result.displayName).toBe('Tây Ninh (Trụ sở Bình Dương)');
    expect(result.optionText).toContain('Tây Ninh (Trụ sở Bình Dương)');
    expect(result.optionText).not.toContain('(61)');
    expect(result.optionText).not.toContain('Trụ sở dời từ');
    expect(result.tooltipText).toContain('Tây Ninh (Trụ sở Bình Dương)');
    expect(result.tooltipText).not.toContain('61');
    expect(result.tooltipText).not.toContain('Trụ sở dời từ');
    expect(result.carriedPlate).toBe('61');
    expect(result.previousCapitalName).toBe('Đồng Nai');
  } finally { await capture(page, '14-ui-tay-ninh-tru-so-binh-duong.png'); }
});


