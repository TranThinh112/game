import { test, expect } from '@playwright/test';

const artifactDir = 'e2e-artifacts/hp-conquest';

async function bridge(page) {
  await page.addScriptTag({ content: `window.__topQa = {
    get provinces() { return provinces; },
    get units() { return units; },
    get(id) { return provinces.find(p => p.id === id); },
    total(id) { return provinces.filter(p => getEmpireId(p) === id).reduce((s, p) => s + (Number(p.hp) || 0), 0); }
  };` });
}

async function resetBattle(page) {
  await page.evaluate(() => resetNewMatch(true));
  await page.waitForTimeout(200);
  await page.addScriptTag({ content: 'matchHasStarted = true; battlePhase = "battle"; window.isPreparationPhase = false;' });
}

async function screenshot(page, file) {
  await page.screenshot({ path: `${artifactDir}/${file}`, fullPage: true });
}

async function assertTop5(page) {
  const snapshot = await page.evaluate(() => {
    updateLeaderboard();
    const grouped = {};
    provinces.forEach(province => {
      const empireId = getEmpireId(province);
      const master = provinces.find(p => p.id === empireId) || province;
      if (!grouped[empireId]) grouped[empireId] = {
        empireId,
        name: master.carriedName || master.name,
        plate: master.carriedPlate || master.plate,
        count: 0,
        totalHp: 0
      };
      grouped[empireId].count += 1;
      grouped[empireId].totalHp += Number(province.hp) || 0;
    });
    const expected = Object.values(grouped)
      .sort((a, b) => b.totalHp - a.totalHp || b.count - a.count || a.name.localeCompare(b.name, 'vi'))
      .slice(0, 5)
      .map(x => ({ ...x, totalHp: Math.round(x.totalHp) }));
    const mapRows = [...document.querySelectorAll('#map-top5-body .map-top5-row')].map(row => {
      const title = row.getAttribute('title') || '';
      const meta = title.match(/· (\d+) tỉnh · ([-\d]+) HP/);
      return {
        name: row.querySelector('.province')?.innerText.trim(),
        plate: row.querySelector('.plate')?.innerText.trim(),
        count: Number(meta?.[1] || 0),
        totalHp: Number(row.querySelector('.hp')?.innerText.match(/[-\d]+/)?.[0]),
        title
      };
    });
    const intelRows = [...document.querySelectorAll('#top-provinces-body tr')].map(row => {
      const cells = [...row.querySelectorAll('td')].map(cell => cell.innerText.trim());
      const match = cells[1]?.match(/^(?:.*?\s)?(.+?)\s*\(([^)]+)\)$/);
      const cleanName = (match?.[1] || '').replace(/^(?:THỦ ĐÔ|ĐÔ|QK\d+)\s+/, '');
      const stats = cells[2]?.match(/(\d+)\s+Tỉnh\s*\(([-\d]+)\s+HP\)/);
      return { name: cleanName, plate: match?.[2] || '', count: Number(stats?.[1] || 0), totalHp: Number(stats?.[2] || 0) };
    });
    return { expected, mapRows, intelRows };
  });
  const expected = snapshot.expected.map(({ empireId, ...row }) => row);
  expect(snapshot.mapRows).toEqual(expected.map(row => ({ ...row, title: expect.stringContaining(`${row.name} · ${row.count} tỉnh · ${row.totalHp} HP`) })));
  expect(snapshot.intelRows).toEqual(expected);
  expect(new Set(snapshot.mapRows.map(row => row.name)).size).toBe(snapshot.mapRows.length);
  expect(new Set(snapshot.intelRows.map(row => `${row.name}|${row.plate}`)).size).toBe(snapshot.intelRows.length);
  return snapshot;
}

async function setupErrors(page) {
  page.__errors = []; page.__consoleErrors = [];
  page.on('pageerror', error => page.__errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Permissions policy violation: compute-pressure')) page.__consoleErrors.push(message.text()); });
}

test.beforeEach(async ({ page }) => {
  await setupErrors(page);
  await page.goto('/#/battle', { waitUntil: 'networkidle' });
  await bridge(page);
});

test.afterEach(async ({ page }, info) => {
  expect(page.__errors, `${info.title} pageerror`).toEqual([]);
  expect(page.__consoleErrors, `${info.title} console errors`).toEqual([]);
});

test('01 - TOP5 tổng HP phe sau khi Lâm Đồng chiếm Bình Phước', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const ld = __topQa.get('lam_dong'); const bp = __topQa.get('binh_phuoc');
      ld.hp = 1000; bp.hp = 1000; updateLeaderboard();
      onProvinceConquered(bp, ld, 'E2E'); updateLeaderboard();
      return { owner: bp.ownerId, hp: bp.hp, total: __topQa.total('lam_dong'), count: provinces.filter(p => getEmpireId(p) === 'lam_dong').length };
    });
    expect(result.owner).toBe('lam_dong'); expect(result.hp).toBe(1000); expect(result.total).toBe(2000); expect(result.count).toBe(2);
    await assertTop5(page);
  } finally { await screenshot(page, '01-top5-tong-hp-phe.png'); }
});

test('02 - TOP5 phe Lâm Đồng chiếm nhiều tỉnh', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const ld = __topQa.get('lam_dong'); const bp = __topQa.get('binh_phuoc'); const dn = __topQa.get('dong_nai');
      ld.hp = 500; bp.hp = 1000; dn.hp = 1200; updateLeaderboard();
      onProvinceConquered(bp, ld, 'E2E'); updateLeaderboard();
      onProvinceConquered(dn, ld, 'E2E'); updateLeaderboard();
      return { count: provinces.filter(p => getEmpireId(p) === 'lam_dong').length, total: __topQa.total('lam_dong'), owners: [bp.ownerId, dn.ownerId] };
    });
    expect(result.count).toBe(3); expect(result.total).toBe(2500); expect(result.owners).toEqual(['lam_dong', 'lam_dong']);
    await assertTop5(page);
  } finally { await screenshot(page, '02-phe-chiem-nhieu-tinh.png'); }
});

test('03 - TOP5 sau khi mất trụ sở nhưng còn lãnh thổ', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const ld = __topQa.get('lam_dong'); const bp = __topQa.get('binh_phuoc'); const hn = __topQa.get('ha_noi');
      ld.hp = 500; bp.hp = 1000; updateLeaderboard();
      onProvinceConquered(bp, ld, 'E2E'); updateLeaderboard();
      onProvinceConquered(ld, hn, 'E2E'); updateLeaderboard();
      const relocatedEmpireId = getEmpireId(bp);
      return { owner: bp.ownerId, name: bp.carriedName, plate: bp.carriedPlate, hp: bp.hp, empireId: relocatedEmpireId, total: __topQa.total(relocatedEmpireId), count: provinces.filter(p => getEmpireId(p) === relocatedEmpireId).length };
    });
    expect(result.owner).toBe('binh_phuoc'); expect(result.name).toBe('Lâm Đồng'); expect(result.plate).toBe('49'); expect(result.empireId).toBe('binh_phuoc');
    expect(result.hp).toBe(1000); expect(result.total).toBe(1000); expect(result.count).toBe(1);
    await assertTop5(page);
  } finally { await screenshot(page, '03-mat-tru-so-con-lanh-tho.png'); }
});

test('04 - TOP5 sau khi mất trụ sở cuối cùng', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const ld = __topQa.get('lam_dong'); const hn = __topQa.get('ha_noi');
      ld.hp = 500; updateLeaderboard(); onProvinceConquered(ld, hn, 'E2E'); updateLeaderboard();
      return { remaining: provinces.filter(p => getEmpireId(p) === 'lam_dong').length, owner: ld.ownerId, hp: ld.hp };
    });
    expect(result.remaining).toBe(0); expect(result.owner).toBe('ha_noi'); expect(result.hp).toBe(1000);
    await assertTop5(page);
  } finally { await screenshot(page, '04-mat-tru-so-cuoi-cung.png'); }
});

test('05 - TOP5 khi Hà Nội và TP. HCM bị chiếm', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const ld = __topQa.get('lam_dong'); const hn = __topQa.get('ha_noi');
      onProvinceConquered(hn, ld, 'E2E'); updateLeaderboard();
      const first = { hp: hn.hp, owner: hn.ownerId, total: __topQa.total('lam_dong') };
      resetNewMatch(true); matchHasStarted = true; battlePhase = 'battle'; window.isPreparationPhase = false;
      const ld2 = __topQa.get('lam_dong'); const hcm = __topQa.get('tp_hcm');
      onProvinceConquered(hcm, ld2, 'E2E'); updateLeaderboard();
      return { first, second: { hp: hcm.hp, owner: hcm.ownerId, total: __topQa.total('lam_dong') } };
    });
    expect(result.first.hp).toBe(1500); expect(result.first.owner).toBe('lam_dong');
    expect(result.second.hp).toBe(1500); expect(result.second.owner).toBe('lam_dong');
    await assertTop5(page);
  } finally { await screenshot(page, '05-ha-noi-tphcm-bi-chiem.png'); }
});

test('06 - TOP5 khi tỉnh thường hồi về 1000 HP', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const hn = __topQa.get('ha_noi'); const bp = __topQa.get('binh_phuoc');
      bp.hp = 100; updateLeaderboard(); onProvinceConquered(bp, hn, 'E2E'); updateLeaderboard();
      return { hp: bp.hp, owner: bp.ownerId, total: __topQa.total('ha_noi'), count: provinces.filter(p => getEmpireId(p) === 'ha_noi').length };
    });
    expect(result.hp).toBe(1000); expect(result.owner).toBe('ha_noi'); expect(result.total).toBe(2500); expect(result.count).toBe(2);
    await assertTop5(page);
  } finally { await screenshot(page, '06-tinh-thuong-hoi-1000.png'); }
});

test('07 - TOP5 sau comment tỉnh đã chiếm', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const bp = __topQa.get('binh_phuoc'); bp.ownerId = 'lam_dong'; bp.ownerName = 'Lâm Đồng'; bp.hp = 1000; updateLeaderboard();
      for (const comment of ['Bình Phước', 'Binh Phuoc', '93']) {
        handleAction({ user: 'Viewer E2E', comment, provinceId: 'binh_phuoc', type: 'comment' }); updateLeaderboard();
      }
      return { hp: bp.hp, total: __topQa.total('lam_dong'), count: provinces.filter(p => getEmpireId(p) === 'lam_dong').length };
    });
    expect(result.hp).toBe(1150); expect(result.total).toBe(2150); expect(result.count).toBe(2);
    await assertTop5(page);
  } finally { await screenshot(page, '07-comment-sau-khi-chiem.png'); }
});

test('08 - TOP5 sau quà tặng tỉnh đã chiếm', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const bp = __topQa.get('binh_phuoc'); bp.ownerId = 'lam_dong'; bp.ownerName = 'Lâm Đồng'; bp.hp = 1000; updateLeaderboard();
      for (const giftValue of [1, 50, 200]) {
        handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'gift', giftValue }); updateLeaderboard();
      }
      return { hp: bp.hp, total: __topQa.total('lam_dong'), count: provinces.filter(p => getEmpireId(p) === 'lam_dong').length, units: units.map(u => u.type) };
    });
    expect(result.hp).toBe(1550); expect(result.total).toBe(2550); expect(result.count).toBe(2); expect(result.units.every(type => type !== 'air' && type !== 'navy')).toBe(true);
    await assertTop5(page);
  } finally { await screenshot(page, '08-qua-tang-sau-khi-chiem.png'); }
});

test('09 - TOP5 khi HP vượt mức gốc', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const bp = __topQa.get('binh_phuoc'); bp.ownerId = 'lam_dong'; bp.ownerName = 'Lâm Đồng'; bp.hp = 1000; updateLeaderboard();
      for (let i = 0; i < 10; i++) { handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'comment' }); updateLeaderboard(); }
      for (const giftValue of [1, 50, 200]) { handleAction({ user: 'Viewer E2E', comment: 'Bình Phước', provinceId: 'binh_phuoc', type: 'gift', giftValue }); updateLeaderboard(); }
      return { hp: bp.hp, total: __topQa.total('lam_dong'), count: provinces.filter(p => getEmpireId(p) === 'lam_dong').length, hasMaxHp: Object.hasOwn(bp, 'maxHp') };
    });
    expect(result.hp).toBe(2050); expect(result.total).toBe(3050); expect(result.count).toBe(2); expect(result.hasMaxHp).toBe(false);
    await assertTop5(page);
  } finally { await screenshot(page, '09-hp-vuot-muc-goc.png'); }
});

test('10 - TOP5 sau hồi tỉnh bị bao vây', async ({ page }) => {
  try {
    await resetBattle(page);
    const result = await page.evaluate(() => {
      const target = __topQa.get('binh_phuoc'); const neighborIds = VN_ADJACENCY[target.id] || [];
      target.ownerId = 'lam_dong'; target.ownerName = 'Lâm Đồng';
      for (const id of neighborIds) { const p = __topQa.get(id); p.ownerId = 'lam_dong'; p.ownerName = 'Lâm Đồng'; }
      target.hp = 500; updateLeaderboard(); const first = checkAndHealEnclaves(); updateLeaderboard();
      target.hp = 1400; const second = checkAndHealEnclaves(); updateLeaderboard();
      return { first, second, hp: target.hp, safe: target.isEnclaveSafe, total: __topQa.total('lam_dong'), count: provinces.filter(p => getEmpireId(p) === 'lam_dong').length };
    });
    expect(result.first).toBe(true); expect(result.second).toBe(false); expect(result.hp).toBe(1400); expect(result.safe).toBe(true);
    await assertTop5(page);
  } finally { await screenshot(page, '10-tinh-bi-bao-vay.png'); }
});







