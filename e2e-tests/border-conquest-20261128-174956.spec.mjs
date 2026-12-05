import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const outputDir = String.raw`C:\Users\Admin\Documents\ChatGPT\Game\e2e-artifacts\test giáp ranh thì chiếm tỉnh khác`;
fs.mkdirSync(outputDir, { recursive: true });
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '');
const screenshotPath = name => path.join(outputDir, `${runId}-${name}.png`);

async function setup(page) {
  await page.goto('/#/battle', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof handleAction === 'function' && typeof resetNewMatch === 'function' && Array.isArray(provinces) && Array.isArray(units) && Array.isArray(marchLines));
  await page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'battle';
    window.isPreparationPhase = false;
    window.__e2eLogs = [];
    const originalAddWarLog = window.addWarLog;
    window.addWarLog = (message, className) => {
      window.__e2eLogs.push(String(message));
      return originalAddWarLog(message, className);
    };
  });
}

async function reset(page) {
  await page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'battle';
    window.isPreparationPhase = false;
    window.__e2eLogs = [];
  });
}

async function snapshot(page) {
  return page.evaluate(() => ({
    units: units.map(unit => ({
      type: unit.type || 'soldier',
      hp: unit.hp,
      provinceId: unit.provinceId,
      targetProvId: unit.targetProvId || null,
      originProvinceId: unit.originProvinceId || null,
      attackTargetProvId: unit.attackTargetProvId || null,
      isMarching: !!unit.isMarching,
      isSieging: !!unit.isSieging,
      isDefending: !!unit.isDefending
    })),
    marchLines: marchLines.map(line => ({
      source: line.srcProv?.id,
      target: line.tgtProv?.id
    })),
    logs: window.__e2eLogs || [],
    floatingDamages: floatingDamages.map(item => item.text),
    bodyText: document.body.innerText
  }));
}

async function prepareExpandedBorder(page, targetHp = null) {
  await reset(page);
  await page.evaluate((targetHpValue) => {
    const vungTau = provinces.find(province => province.id === 'ba_ria_vung_tau');
    const dongNai = provinces.find(province => province.id === 'dong_nai');
    const binhDuong = provinces.find(province => province.id === 'binh_duong');
    dongNai.ownerId = vungTau.id;
    dongNai.ownerName = vungTau.name;
    dongNai.color = vungTau.color;
    binhDuong.ownerId = binhDuong.id;
    binhDuong.ownerName = binhDuong.name;
    if (targetHpValue !== null) binhDuong.hp = targetHpValue;
  }, targetHp);
}

test.beforeEach(async ({ page }) => {
  page.__pageErrors = [];
  page.__consoleErrors = [];
  page.on('pageerror', error => page.__pageErrors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Permissions policy violation: compute-pressure')) page.__consoleErrors.push(message.text());
  });
  await setup(page);
});

test.afterEach(async ({ page }, testInfo) => {
  expect(page.__pageErrors, `${testInfo.title} pageerror`).toEqual([]);
  expect(page.__consoleErrors, `${testInfo.title} console errors`).toEqual([]);
});

test('01 - Đánh trực tiếp 72 -> 60 giáp ranh', async ({ page }) => {
  await page.evaluate(() => handleAction({ user: 'E2E-DIRECT-72-60', comment: '72 - 60', type: 'comment' }));
  await page.waitForFunction(() => marchLines.some(line => line.srcProv?.id === 'ba_ria_vung_tau' && line.tgtProv?.id === 'dong_nai'));
  await page.waitForTimeout(1);
  await page.screenshot({ path: screenshotPath('01-danh-truc-tiep-72-60.png'), fullPage: true });
  const result = await snapshot(page);
  expect(result.floatingDamages).not.toContain('NGOÀI PHẠM VI!');
  expect(result.logs.some(log => !log.includes('không nằm trong phạm vi'))).toBeTruthy();
  expect(result.marchLines).toEqual(expect.arrayContaining([{ source: 'ba_ria_vung_tau', target: 'dong_nai' }]));
  expect(result.units).toEqual(expect.arrayContaining([expect.objectContaining({ originProvinceId: 'ba_ria_vung_tau', attackTargetProvId: 'dong_nai' })]));
  expect(result.units.some(unit => (unit.isMarching && unit.provinceId === 'ba_ria_vung_tau' && unit.targetProvId === 'dong_nai') || (unit.isSieging && unit.provinceId === 'dong_nai' && unit.originProvinceId === 'ba_ria_vung_tau' && unit.attackTargetProvId === 'dong_nai'))).toBeTruthy();
  expect(result.logs.some(log => log.includes('72') && log.includes('Đồng Nai'))).toBeTruthy();
});

test('02 - Phe 72 mở rộng qua Đồng Nai đánh Bình Dương', async ({ page }) => {
  await prepareExpandedBorder(page);
  await page.evaluate(() => handleAction({ user: 'E2E-EXPANDED-72-61', comment: '72 - 61', type: 'comment' }));
  await page.waitForFunction(() => marchLines.some(line => line.srcProv?.id === 'dong_nai' && line.tgtProv?.id === 'binh_duong'));
  await page.waitForFunction(() => units.some(unit => unit.provinceId === 'dong_nai' && unit.targetProvId === 'binh_duong'), null, { polling: 1, timeout: 5000 }).catch(() => {});
  await page.screenshot({ path: screenshotPath('02-phe-72-mo-rong-danh-61.png'), fullPage: true });
  const result = await snapshot(page);
  expect(result.floatingDamages).not.toContain('NGOÀI PHẠM VI!');
  expect(result.logs.some(log => log.includes('không nằm trong phạm vi'))).toBeFalsy();
  expect(result.logs).toContain('Phe 72 điều quân từ Đồng Nai tiến công [Bình Dương].');
  expect(result.marchLines).toEqual(expect.arrayContaining([{ source: 'dong_nai', target: 'binh_duong' }]));
  expect(result.units).toEqual(expect.arrayContaining([expect.objectContaining({ originProvinceId: 'dong_nai', attackTargetProvId: 'binh_duong' })]));
  expect(result.units.some(unit => (unit.isMarching && unit.provinceId === 'dong_nai' && unit.targetProvId === 'binh_duong') || (unit.isSieging && unit.provinceId === 'binh_duong' && unit.originProvinceId === 'dong_nai' && unit.attackTargetProvId === 'binh_duong'))).toBeTruthy();
});

test('03 - Bình Dương bị phe 72 chiếm thật sự', async ({ page }) => {
  await prepareExpandedBorder(page, 100);
  await page.evaluate(() => handleAction({ user: 'E2E-CONQUEST-72-61', comment: '72 - 61', type: 'comment' }));
  await page.screenshot({ path: screenshotPath('03-truoc-khi-binh-duong-bi-chiem.png'), fullPage: true });
  await page.waitForFunction(() => {
    const target = provinces.find(province => province.id === 'binh_duong');
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    return target && source && getEmpireId(target) === getEmpireId(source);
  }, null, { timeout: 15000 });
  await page.screenshot({ path: screenshotPath('04-binh-duong-bi-phe-72-chiem.png'), fullPage: true });
  const result = await page.evaluate(() => {
    const target = provinces.find(province => province.id === 'binh_duong');
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    return {
      sameEmpire: getEmpireId(target) === getEmpireId(source),
      owner: target.ownerId,
      color: target.color,
      sourceColor: source.color,
      hp: target.hp,
      active: units.filter(unit => unit.targetProvId === 'binh_duong' || (unit.provinceId === 'binh_duong' && unit.isMarching)).length,
      total: provinces.filter(province => getEmpireId(province) === getEmpireId(source)).reduce((sum, province) => sum + Number(province.hp || 0), 0)
    };
  });
  expect(result.sameEmpire).toBeTruthy();
  expect(result.owner).toBe('ba_ria_vung_tau');
  expect(result.color).toBe(result.sourceColor);
  expect(result.hp).toBe(1000);
  expect(result.active).toBe(0);
  expect(result.total).toBeGreaterThanOrEqual(3000);
});

test('04 - Màu lãnh thổ sau khi chiếm', async ({ page }) => {
  await prepareExpandedBorder(page, 100);
  await page.evaluate(() => handleAction({ user: 'E2E-COLOR-72-61', comment: '72 - 61', type: 'comment' }));
  await page.waitForFunction(() => {
    const target = provinces.find(province => province.id === 'binh_duong');
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    return getEmpireId(target) === getEmpireId(source);
  }, null, { timeout: 15000 });
  await page.screenshot({ path: screenshotPath('05-mau-lanh-tho-sau-khi-chiem.png'), fullPage: true });
  const result = await page.evaluate(() => {
    const target = provinces.find(province => province.id === 'binh_duong');
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    return { sameEmpire: getEmpireId(target) === getEmpireId(source), targetColor: target.color, sourceColor: source.color, hp: target.hp };
  });
  expect(result.sameEmpire).toBeTruthy();
  expect(result.targetColor).toBe(result.sourceColor);
  expect(result.hp).toBe(1000);
});

test('05 - TOP 5 sau khi phe 72 chiếm Bình Dương', async ({ page }) => {
  await prepareExpandedBorder(page);
  await page.evaluate(() => {
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    for (const id of ['dong_nai', 'binh_duong']) {
      const province = provinces.find(item => item.id === id);
      province.ownerId = source.id;
      province.ownerName = source.name;
      province.color = source.color;
      province.hp = 1000;
    }
    updateLeaderboard();
  });
  await page.screenshot({ path: screenshotPath('06-top-5-sau-khi-phe-72-chiem-61.png'), fullPage: true });
  const result = await page.evaluate(() => {
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    const total = provinces.filter(province => getEmpireId(province) === getEmpireId(source)).reduce((sum, province) => sum + Number(province.hp || 0), 0);
    const rows = [...document.querySelectorAll('#top-provinces-body tr')].map(row => row.innerText);
    return { total, rows, appearances: rows.filter(row => row.includes('72') || row.includes('Vũng Tàu') || row.includes('Bà Rịa')).length };
  });
  expect(result.total).toBe(3000);
  expect(result.appearances).toBeLessThanOrEqual(1);
});

test('06 - Đánh ngoài phạm vi bị chặn', async ({ page }) => {
  const before = await page.evaluate(() => { const target = provinces.find(province => province.id === 'phu_tho'); return { owner: target.ownerId, hp: target.hp, units: units.length, lines: marchLines.length }; });
  await page.evaluate(() => handleAction({ user: 'E2E-INVALID', comment: '72 - 19', type: 'comment' }));
  await page.screenshot({ path: screenshotPath('07-72-danh-ngoai-pham-vi-bi-chan.png'), fullPage: true });
  const result = await page.evaluate(beforeState => {
    const target = provinces.find(province => province.id === 'phu_tho');
    return { owner: target.ownerId, hp: target.hp, units: units.length, lines: marchLines.length, logs: window.__e2eLogs, floatingDamages: floatingDamages.map(item => item.text), before: beforeState };
  }, before);
  expect(result.floatingDamages).toContain('NGOÀI PHẠM VI!');
  expect(result.logs.some(log => log.includes('không nằm trong phạm vi'))).toBeTruthy();
  expect(result.lines).toBe(before.lines);
  expect(result.units).toBe(before.units);
  expect(result.owner).toBe(before.owner);
  expect(result.hp).toBe(before.hp);
});

test('07 - Đánh tỉnh cùng phe bị chặn', async ({ page }) => {
  const result = await page.evaluate(() => {
    const source = provinces.find(province => province.id === 'ba_ria_vung_tau');
    const target = provinces.find(province => province.id === 'binh_duong');
    target.ownerId = source.id;
    target.ownerName = source.name;
    target.color = source.color;
    const before = { hp: target.hp, owner: target.ownerId };
    handleAction({ user: 'E2E-SAME-EMPIRE', comment: '72 - 61', type: 'comment' });
    return { before, after: { hp: target.hp, owner: target.ownerId }, units: units.length, lines: marchLines.length, logs: window.__e2eLogs, floatingDamages: floatingDamages.map(item => item.text) };
  });
  await page.screenshot({ path: screenshotPath('08-danh-tinh-cung-phe-bi-chan.png'), fullPage: true });
  expect(result.floatingDamages).toContain('CÙNG PHE!');
  expect(result.logs.some(log => log.includes('cùng phe'))).toBeTruthy();
  expect(result.units).toBe(0);
  expect(result.lines).toBe(0);
  expect(result.before).toEqual(result.after);
});

test('08 - MB TC không bị ảnh hưởng bởi logic giáp ranh', async ({ page }) => {
  const result = await page.evaluate(() => {
    matchTimeRemaining = 419;
    lastAirStrike = 0;
    lastNavyStrike = 0;
    const before = { units: units.length, lines: marchLines.length };
    handleAction({ user: 'E2E-MB', comment: '72 - 61 MB', type: 'comment' });
    const afterMb = { units: units.length, lines: marchLines.length };
    lastAirStrike = 0;
    lastNavyStrike = 0;
    handleAction({ user: 'E2E-TC', comment: '72 - 61 TC', type: 'comment' });
    return { before, afterMb, afterTc: { units: units.length, lines: marchLines.length }, logs: window.__e2eLogs, types: units.map(unit => unit.type || 'soldier') };
  });
  await page.screenshot({ path: screenshotPath('09-kiem-tra-mb-tc.png'), fullPage: true });
  expect(result.afterMb).toEqual(result.before);
  expect(result.afterTc).toEqual(result.before);
  expect(result.types).not.toContain('air');
  expect(result.types).not.toContain('navy');
  expect(result.logs.some(log => log.includes('chưa có quyền điều động máy bay'))).toBeTruthy();
  expect(result.logs.some(log => log.includes('chưa có quyền điều động tàu chiến'))).toBeTruthy();
});
