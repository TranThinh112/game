import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const outputDir = String.raw`C:\Users\Admin\Documents\ChatGPT\Game\e2e-artifacts\test hải quân kio qyuaabn`;
fs.mkdirSync(outputDir, { recursive: true });
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '');
const imagePath = (name) => path.join(outputDir, `${runId}-${name}`);

async function setup(page) {
  await page.goto('/#/battle', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof handleAction === 'function' && typeof resetNewMatch === 'function' && typeof triggerAirStrikeOrder === 'function' && typeof triggerNavyStrikeOrder === 'function' && typeof toggleAuto === 'function' && Array.isArray(provinces) && Array.isArray(airMissions) && Array.isArray(navalMissions));
  await page.evaluate(() => {
    resetNewMatch(true); matchHasStarted = true; battlePhase = 'battle'; window.isPreparationPhase = false; matchTimeRemaining = 420;
    lastAirStrike = 0; lastNavyStrike = 0; airMissions.length = 0; navalMissions.length = 0; units.length = 0; marchLines.length = 0; stopAllSpeech();
    window.__spoken = [];
    if (!document.getElementById('select-source-prov')) {
      const select = document.createElement('select');
      select.id = 'select-source-prov';
      for (const id of ['ha_noi', 'tp_hcm']) {
        const option = document.createElement('option');
        option.value = id;
        select.appendChild(option);
      }
      document.body.appendChild(select);
    }
    const originalSpeakText = window.speakText;
    window.speakText = (text, ...args) => { window.__spoken.push(String(text)); return originalSpeakText(text, ...args); };
  });
}

async function setOwnership(page, baseId, controllerId = null) {
  await page.evaluate(({ baseId, controllerId }) => {
    const base = provinces.find(p => p.id === baseId); const controller = provinces.find(p => p.id === (controllerId || baseId));
    base.ownerId = controller.id; base.ownerName = controller.name; base.color = controller.color;
  }, { baseId, controllerId });
}

async function selectSource(page, id) {
  await page.evaluate((sourceId) => { const select = document.getElementById('select-source-prov'); if (!select) throw new Error('Không tìm thấy select-source-prov'); select.value = sourceId; }, id);
}

async function snapshot(page) {
  return page.evaluate(() => ({
    airMissions: airMissions.map(m => ({ src: m.srcProv?.id, target: m.tgtProv?.id, commanderName: m.commanderName, zoneName: m.zoneName })),
    navalMissions: navalMissions.map(m => ({ src: m.srcProv?.id, target: m.tgtProv?.id, commanderName: m.commanderName, zoneName: m.zoneName })),
    spoken: [...(window.__spoken || [])], lastSpokenText, speechQueue: [...speechQueue], logs: matchWarHistory.slice(-20).map(x => x.text), pageLogs: [...document.querySelectorAll('#war-log-stream .log-item')].map(x => x.textContent)
  }));
}

function assertIdentity(result, expected, forbidden, requireSpeech = true) {
  const missionLabels = [...result.airMissions, ...result.navalMissions].flatMap(m => [m.zoneName, m.commanderName]);
  const allText = [...missionLabels, ...result.spoken, result.lastSpokenText, ...result.speechQueue, ...result.logs, ...result.pageLogs].filter(Boolean).join(' | ');
  console.log(JSON.stringify({ expected, missions: [...result.airMissions, ...result.navalMissions], spoken: result.spoken, lastSpokenText: result.lastSpokenText, logs: result.logs }, null, 2));
  expect(allText).toContain(expected);
  if (requireSpeech) expect([...result.spoken, result.lastSpokenText, ...result.speechQueue].filter(Boolean).join(' | ')).toContain(expected);
  if (forbidden) expect(allText).not.toContain(forbidden); expect(result.airMissions.length + result.navalMissions.length).toBeGreaterThan(0); expect(result.logs.length).toBeGreaterThan(0); return allText;
}

async function screenshot(page, name) { await page.screenshot({ path: imagePath(name), fullPage: true }); }

test.describe('Không quân/Hải quân xưng danh khi căn cứ bị chiếm', () => {
  test('01 - Hà Nội độc lập giữ danh xưng Không quân', async ({ page }) => {
    await setup(page); await selectSource(page, 'ha_noi'); await page.evaluate(() => { Math.random = () => 0; triggerAirStrikeOrder(); }); const result = await snapshot(page); await screenshot(page, '01-hanoi-doc-lap-khong-quan.png'); assertIdentity(result, 'BỘ TƯ LỆNH THỦ ĐÔ'); expect(result.airMissions.some(m => m.src === 'ha_noi' && m.zoneName === 'BỘ TƯ LỆNH THỦ ĐÔ')).toBe(true);
  });

  test('02 - Hải Phòng chiếm Hà Nội vẫn xưng danh Không quân kiểm soát Hà Nội', async ({ page }) => {
    await setup(page); await setOwnership(page, 'ha_noi', 'hai_phong'); await selectSource(page, 'ha_noi'); await page.evaluate(() => { Math.random = () => 0; triggerAirStrikeOrder(); }); const result = await snapshot(page); await screenshot(page, '02-hanoi-bi-hai-phong-chiem-khong-quan.png'); assertIdentity(result, 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)', 'BỘ TƯ LỆNH THỦ ĐÔ'); expect(result.airMissions.some(m => m.src === 'ha_noi' && m.zoneName === 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)')).toBe(true);
  });

  test('03 - TP.HCM độc lập giữ danh xưng Hải quân', async ({ page }) => {
    await setup(page); await selectSource(page, 'tp_hcm'); await page.evaluate(() => { Math.random = () => 0.99; triggerNavyStrikeOrder(); }); const result = await snapshot(page); await screenshot(page, '03-tphcm-doc-lap-hai-quan.png'); assertIdentity(result, 'ĐẠI ĐÔ THỊ TP. HCM'); expect(result.navalMissions.some(m => m.src === 'tp_hcm' && m.zoneName === 'ĐẠI ĐÔ THỊ TP. HCM')).toBe(true);
  });

  test('04 - Hải Phòng chiếm TP.HCM vẫn xưng danh Hải quân kiểm soát TP.HCM', async ({ page }) => {
    await setup(page); await setOwnership(page, 'tp_hcm', 'hai_phong'); await selectSource(page, 'tp_hcm'); await page.evaluate(() => { Math.random = () => 0.99; triggerNavyStrikeOrder(); }); const result = await snapshot(page); await screenshot(page, '04-tphcm-bi-hai-phong-chiem-hai-quan.png'); assertIdentity(result, 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)', 'ĐẠI ĐÔ THỊ TP. HCM'); expect(result.navalMissions.some(m => m.src === 'tp_hcm' && m.zoneName === 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)')).toBe(true);
  });

  test('05 - Auto-War dùng đúng danh xưng khi căn cứ Hà Nội bị chiếm', async ({ page }) => {
    await setup(page); await setOwnership(page, 'ha_noi', 'hai_phong');
    await page.evaluate(() => { let calls = 0; const values = [0, 0, 0, 0.99]; Math.random = () => values[Math.min(calls++, values.length - 1)]; toggleAuto(); battlePhase = 'battle'; window.isPreparationPhase = false; matchTimeRemaining = 420; lastAutoStrikeTime = 0; });
    await page.waitForFunction(() => matchWarHistory.some(x => x.text.includes('KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)')), null, { timeout: 8000 }); const result = await snapshot(page); await screenshot(page, '05-auto-war-can-cu-bi-chiem.png'); await page.evaluate(() => { if (autoTimer) toggleAuto(); }); assertIdentity(result, 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)', 'BỘ TƯ LỆNH THỦ ĐÔ');
  });

  test('06 - Comment MB dùng đúng danh xưng khi Hà Nội bị chiếm', async ({ page }) => {
    await setup(page); await setOwnership(page, 'ha_noi', 'hai_phong'); await page.evaluate(() => handleAction({ user: 'E2E-MB-CAPTURED-BASE', comment: '30 - 23 MB', type: 'comment' })); const result = await snapshot(page); await screenshot(page, '06-comment-mb-can-cu-bi-chiem.png'); assertIdentity(result, 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)', 'BỘ TƯ LỆNH THỦ ĐÔ'); expect(result.airMissions.some(m => m.zoneName === 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)')).toBe(true);
  });

  test('07 - Comment TC dùng đúng danh xưng khi TP.HCM bị chiếm', async ({ page }) => {
    await setup(page); await setOwnership(page, 'tp_hcm', 'hai_phong'); await page.evaluate(() => handleAction({ user: 'E2E-TC-CAPTURED-BASE', comment: '51 - 72 TC', type: 'comment' })); const result = await snapshot(page); await screenshot(page, '07-comment-tc-can-cu-bi-chiem.png'); assertIdentity(result, 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)', 'ĐẠI ĐÔ THỊ TP. HCM'); expect(result.navalMissions.some(m => m.zoneName === 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)')).toBe(true);
  });
});





