import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const outputDir = String.raw`C:\Users\Admin\Documents\ChatGPT\Game\e2e-artifacts\test hải quân kio qyuaabn  (kiểm tra)`;
fs.mkdirSync(outputDir, { recursive: true });
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '');
const image = name => path.join(outputDir, `${runId}-${name}`);

async function openBattle(page) {
  await page.goto('/#/battle', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof handleAction === 'function' && typeof resetNewMatch === 'function' && Array.isArray(provinces) && Array.isArray(airMissions) && Array.isArray(navalMissions));
  await page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'battle';
    window.isPreparationPhase = false;
    matchTimeRemaining = 419;
    lastAirStrike = 0;
    lastNavyStrike = 0;
    lastAutoStrikeTime = 0;
    isVictoryTriggered = false;
    window.__warLogs = [];
    window.__speechCalls = [];
    const originalWarLog = window.addWarLog;
    const originalSpeak = window.speakText;
    window.addWarLog = (message, className) => {
      window.__warLogs.push(String(message));
      return originalWarLog(message, className);
    };
    window.speakText = (text, priority = false) => {
      window.__speechCalls.push({ text: String(text), priority: !!priority });
      return originalSpeak(text, priority);
    };
    stopAllSpeech();
    if (!document.getElementById('select-source-prov')) { const e = document.createElement('select'); e.id = 'select-source-prov'; document.body.appendChild(e); }
    if (!document.getElementById('select-target-prov')) { const e = document.createElement('select'); e.id = 'select-target-prov'; document.body.appendChild(e); }
    for (const id of ['btn-air-strike', 'btn-navy-strike']) { if (!document.getElementById(id)) { const e = document.createElement('button'); e.id = id; document.body.appendChild(e); } }
    updateProvinceDropdownLabels();
    updateTargetDropdown();
  });
}

async function setCapturedBase(page, baseId, controllerId = 'hai_phong') {
  await page.evaluate(({ baseId, controllerId }) => {
    const base = provinces.find(p => p.id === baseId);
    const controller = provinces.find(p => p.id === controllerId);
    base.ownerId = controller.id;
    base.ownerName = controller.name;
    base.color = controller.color;
    base.carriedName = undefined;
    base.carriedPlate = undefined;
    updateProvinceDropdownLabels();
    updateTargetDropdown();
    updateStrikeButtonsVisibility();
  }, { baseId, controllerId });
}

async function setSource(page, id) {
  await page.evaluate(id => {
    const select = document.getElementById('select-source-prov');
    select.value = id;
    updateTargetDropdown();
    updateStrikeButtonsVisibility();
  }, id);
}

async function captureAfterLog(page, file, phrase) {
  try { await page.waitForFunction(phrase => (window.__warLogs || []).some(log => log.includes(phrase)), phrase, { timeout: 5000 }); } catch (error) { await page.screenshot({ path: file, fullPage: true }); throw error; }
  await page.screenshot({ path: file, fullPage: true });
}

async function runtime(page) {
  return page.evaluate(() => ({
    airMissions: airMissions.map(m => ({ src: m.srcProv?.id, target: m.tgtProv?.id, commanderName: m.commanderName, zoneName: m.zoneName })),
    navalMissions: navalMissions.map(m => ({ src: m.srcProv?.id, target: m.tgtProv?.id, commanderName: m.commanderName, zoneName: m.zoneName })),
    warLogs: window.__warLogs || [],
    speechCalls: window.__speechCalls || [],
    speechQueue: typeof speechQueue !== 'undefined' ? [...speechQueue] : [],
    bodyText: document.body.innerText
  }));
}

async function assertNoRuntimeErrors(page, errors, consoleErrors, title) {
  expect(errors, `${title} pageerror`).toEqual([]);
  expect(consoleErrors, `${title} console errors`).toEqual([]);
}

function installErrorCapture(page) {
  const errors = [];
  const consoleErrors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Permissions policy violation: compute-pressure')) consoleErrors.push(message.text());
  });
  return { errors, consoleErrors };
}

async function forceAutoStrike(page, baseId, type, targetId, controllerId = 'hai_phong') {
  await page.evaluate(({ baseId, type, targetId, controllerId }) => {
    for (const province of provinces) {
      if (province.id === targetId) {
        province.ownerId = province.id;
        province.ownerName = province.name;
      } else {
        province.ownerId = controllerId;
        province.ownerName = provinces.find(p => p.id === controllerId).name;
        province.color = provinces.find(p => p.id === controllerId).color;
      }
    }
    const base = provinces.find(p => p.id === baseId);
    base.ownerId = controllerId;
    base.ownerName = provinces.find(p => p.id === controllerId).name;
    const originalSetInterval = window.setInterval;
    const originalClearInterval = window.clearInterval;
    window.__capturedIntervals = [];
    window.setInterval = (fn, ms) => {
      const handle = { fn, ms };
      window.__capturedIntervals.push(handle);
      return handle;
    };
    window.clearInterval = () => {};
    toggleAuto();
    matchHasStarted = true;
    battlePhase = 'battle';
    window.isPreparationPhase = false;
    matchTimeRemaining = 419;
    lastAutoStrikeTime = 0;
    const callback = window.__capturedIntervals.find(item => item.ms === 1400)?.fn;
    if (!callback) throw new Error('Không thu được callback Auto-War 1400ms');
    const values = baseId === 'tp_hcm' ? [0.99, 0, 0, 0.8] : [0, 0, 0.4];
    const originalRandom = Math.random;
    Math.random = () => values.length ? values.shift() : 0;
    callback();
    Math.random = originalRandom;
    window.setInterval = originalSetInterval;
    window.clearInterval = originalClearInterval;
    const target = provinces.find(p => p.id === targetId);
    if (!target) throw new Error(`Không tìm thấy mục tiêu ${targetId}`);
  }, { baseId, type, targetId, controllerId });
  await page.waitForTimeout(120);
}

test('01 - Hà Nội độc lập giữ danh xưng BỘ TƯ LỆNH THỦ ĐÔ', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await setSource(page, 'ha_noi');
    await page.evaluate(() => { Math.random = () => 0; triggerAirStrikeOrder(); });
    await captureAfterLog(page, image('01-hanoi-doc-lap-khong-quan.png'), 'BỘ TƯ LỆNH THỦ ĐÔ');
    const result = await runtime(page);
    expect(result.airMissions.length).toBe(1);
    expect(result.airMissions[0].zoneName).toBe('BỘ TƯ LỆNH THỦ ĐÔ');
    expect(result.warLogs.some(log => log.includes('BỘ TƯ LỆNH THỦ ĐÔ'))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes('BỘ TƯ LỆNH THỦ ĐÔ'))).toBeTruthy();
    expect(result.warLogs.some(log => log.includes('KHÔNG QUÂN HẢI PHÒNG'))).toBeFalsy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '01');
  }
});

test('02 - Hải Phòng chiếm Hà Nội vẫn xưng danh Không quân Hải Phòng', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await setCapturedBase(page, 'ha_noi');
    await setSource(page, 'ha_noi');
    await page.evaluate(() => { Math.random = () => 0; triggerAirStrikeOrder(); });
    const phrase = 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)';
    await captureAfterLog(page, image('02-hanoi-bi-hai-phong-chiem-khong-quan.png'), phrase);
    const result = await runtime(page);
    expect(result.airMissions[0].zoneName).toBe(phrase);
    expect(result.warLogs.some(log => log.includes(phrase))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes(phrase))).toBeTruthy();
    expect(result.warLogs.some(log => log.includes('BỘ TƯ LỆNH THỦ ĐÔ'))).toBeFalsy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '02');
  }
});

test('03 - TP.HCM độc lập giữ danh xưng ĐẠI ĐÔ THỊ TP. HCM qua Auto-War', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await forceAutoStrike(page, 'tp_hcm', 'navy', 'ba_ria_vung_tau', 'tp_hcm');
    const immediate = await runtime(page);
    const phrase = 'ĐẠI ĐÔ THỊ TP. HCM';
    await captureAfterLog(page, image('03-tphcm-doc-lap-hai-quan.png'), phrase);
    const result = await runtime(page);
    expect(result.navalMissions.length).toBe(1);
    expect(result.navalMissions[0].zoneName).toBe(phrase);
    expect(result.warLogs.some(log => log.includes(phrase))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes(phrase))).toBeTruthy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '03');
  }
});

test('04 - Hải Phòng chiếm TP.HCM vẫn xưng danh Hải quân Hải Phòng', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await setCapturedBase(page, 'tp_hcm');
    await setSource(page, 'tp_hcm');
    await page.evaluate(() => { Math.random = () => 0; triggerNavyStrikeOrder(); });
    const phrase = 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)';
    await captureAfterLog(page, image('04-tphcm-bi-hai-phong-chiem-hai-quan.png'), phrase);
    const result = await runtime(page);
    expect(result.navalMissions.length).toBe(1);
    expect(result.navalMissions[0].zoneName).toBe(phrase);
    expect(result.warLogs.some(log => log.includes(phrase))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes(phrase))).toBeTruthy();
    expect(result.warLogs.some(log => log.includes('ĐẠI ĐÔ THỊ TP. HCM'))).toBeFalsy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '04');
  }
});

test('05 - Auto-War giữ danh xưng khi căn cứ bị chiếm', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await forceAutoStrike(page, 'ha_noi', 'air', 'phu_tho');
    const phrase = 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)';
    await captureAfterLog(page, image('05-auto-war-can-cu-bi-chiem.png'), phrase);
    const result = await runtime(page);
    expect(result.airMissions.length).toBe(1);
    expect(result.airMissions[0].zoneName).toBe(phrase);
    expect(result.warLogs.some(log => log.includes(phrase))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes(phrase))).toBeTruthy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '05');
  }
});

test('06 - Comment MB giữ danh xưng căn cứ bị chiếm', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await setCapturedBase(page, 'ha_noi');
    await page.evaluate(() => { Math.random = () => 0.4; handleAction({ user: 'E2E-COMMENT-MB', comment: '30 - 19 MB', type: 'comment' }); });
    const phrase = 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)';
    await captureAfterLog(page, image('06-comment-mb-can-cu-bi-chiem.png'), phrase);
    const result = await runtime(page);
    expect(result.airMissions.some(m => m.zoneName === phrase)).toBeTruthy();
    expect(result.warLogs.some(log => log.includes(phrase))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes(phrase))).toBeTruthy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '06');
  }
});

test('07 - Comment TC giữ danh xưng căn cứ bị chiếm', async ({ page }) => {
  const { errors, consoleErrors } = installErrorCapture(page);
  await openBattle(page);
  try {
    await setCapturedBase(page, 'tp_hcm');
    await page.evaluate(() => { Math.random = () => 0.8; handleAction({ user: 'E2E-COMMENT-TC', comment: '51 - 60 TC', type: 'comment' }); });
    const phrase = 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)';
    await captureAfterLog(page, image('07-comment-tc-can-cu-bi-chiem.png'), phrase);
    const result = await runtime(page);
    expect(result.navalMissions.some(m => m.zoneName === phrase)).toBeTruthy();
    expect(result.warLogs.some(log => log.includes(phrase))).toBeTruthy();
    expect(result.speechCalls.some(call => call.text.includes(phrase))).toBeTruthy();
  } finally {
    await assertNoRuntimeErrors(page, errors, consoleErrors, '07');
  }
});



