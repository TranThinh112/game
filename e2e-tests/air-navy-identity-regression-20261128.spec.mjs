import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const outputDir = String.raw`C:\Users\Admin\Documents\ChatGPT\Game\e2e-artifacts\test hải quân kio qyuaabn`;
fs.mkdirSync(outputDir, { recursive: true });
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '');
const screenshotPath = name => path.join(outputDir, `${runId}-${name}`);

function installCapture(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Permissions policy violation: compute-pressure')) consoleErrors.push(message.text());
  });
  return { pageErrors, consoleErrors };
}

async function openFreshBattle(page) {
  await page.goto('/#/battle/vietnam_63', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof handleAction === 'function' && typeof resetNewMatch === 'function' && typeof triggerAirStrikeOrder === 'function' && typeof triggerNavyStrikeOrder === 'function' && typeof toggleAuto === 'function' && Array.isArray(provinces) && Array.isArray(airMissions) && Array.isArray(navalMissions));
  await page.evaluate(() => {
    resetNewMatch(true); matchHasStarted = true; battlePhase = 'battle'; window.isPreparationPhase = false; matchTimeRemaining = 420;
    lastAirStrike = 0; lastNavyStrike = 0; lastAutoStrikeTime = 0; airMissions.length = 0; navalMissions.length = 0; units.length = 0; marchLines.length = 0; stopAllSpeech();
    window.__e2eWarLogs = []; window.__e2eSpeech = [];
    const originalAddWarLog = window.addWarLog; const originalSpeakText = window.speakText;
    window.addWarLog = (message, className) => { window.__e2eWarLogs.push(String(message)); return originalAddWarLog(message, className); };
    window.speakText = (text, priority = false) => { window.__e2eSpeech.push({ text: String(text), priority: !!priority }); return originalSpeakText(text, priority); };
    if (!document.getElementById('select-source-prov')) { const select = document.createElement('select'); select.id = 'select-source-prov'; document.body.appendChild(select); }
    const sourceSelect = document.getElementById('select-source-prov'); sourceSelect.innerHTML = '';
    for (const id of ['ha_noi', 'tp_hcm']) { const option = document.createElement('option'); option.value = id; option.textContent = id; sourceSelect.appendChild(option); }
  });
}

async function setSource(page, id) {
  await page.evaluate(sourceId => { const select = document.getElementById('select-source-prov'); select.value = sourceId; if (typeof updateTargetDropdown === 'function') updateTargetDropdown(); if (typeof updateStrikeButtonsVisibility === 'function') updateStrikeButtonsVisibility(); }, id);
}

async function setCapturedBase(page, baseId, controllerId = 'hai_phong') {
  await page.evaluate(({ baseId, controllerId }) => {
    const base = provinces.find(province => province.id === baseId); const controller = provinces.find(province => province.id === controllerId);
    base.ownerId = controller.id; base.ownerName = controller.name; base.color = controller.color;
    if (typeof updateProvinceDropdownLabels === 'function') updateProvinceDropdownLabels(); if (typeof updateTargetDropdown === 'function') updateTargetDropdown(); if (typeof updateStrikeButtonsVisibility === 'function') updateStrikeButtonsVisibility();
  }, { baseId, controllerId });
}

async function waitForVisibleLog(page, phrase) {
  await page.waitForFunction(expected => { const warLog = document.querySelector('#war-log-stream'); return (window.__e2eWarLogs || []).some(log => log.includes(expected)) && !!warLog && warLog.innerText.includes(expected); }, phrase, { timeout: 8000 });
}

async function snapshot(page) {
  return page.evaluate(() => {
    const uiText = document.querySelector('#war-log-stream')?.innerText || document.body.innerText;
    const missionData = [
      ...airMissions.map(mission => ({ type: 'air', srcProvId: mission.srcProv?.id, commanderName: mission.commanderName, zoneName: mission.zoneName })),
      ...navalMissions.map(mission => ({ type: 'navy', srcProvId: mission.srcProv?.id, commanderName: mission.commanderName, zoneName: mission.zoneName }))
    ];
    const logs = window.__e2eWarLogs || []; const speech = window.__e2eSpeech || [];
    const speechText = [...speech.map(item => item.text), ...(typeof speechQueue !== 'undefined' ? [...speechQueue] : [])].join(' | ');
    return { missionData, uiText, logs, speech, speechText };
  });
}

async function finishCase(page, caseName, expected, forbidden, expectedType, expectedSource, errors, speechMustContainExpected = true) {
  await waitForVisibleLog(page, expected); const result = await snapshot(page); await page.screenshot({ path: screenshotPath(caseName), fullPage: true });
  const matchingMission = result.missionData.find(mission => mission.type === expectedType && mission.srcProvId === expectedSource);
  const actual = { source: matchingMission?.srcProvId || null, commanderName: matchingMission?.commanderName || null, zoneName: matchingMission?.zoneName || null, warLogs: result.logs.filter(log => log.includes(expected) || (forbidden && log.includes(forbidden))), speech: result.speech.filter(item => item.text.includes(expected)).map(item => item.text), uiContainsExpected: result.uiText.includes(expected), mission: matchingMission || null };
  console.log(`E2E_CASE_REPORT ${JSON.stringify({ caseName, expected, actual }, null, 2)}`);
  expect(matchingMission, `${caseName}: mission source/type`).toBeTruthy(); expect(matchingMission.zoneName, `${caseName}: mission zoneName`).toBe(expected); expect(result.uiText, `${caseName}: UI war log`).toContain(expected); expect(result.logs.join(' | '), `${caseName}: war log`).toContain(expected); expect(result.speechText, `${caseName}: speech or queue`).not.toBe(''); if (speechMustContainExpected) expect(result.speechText, `${caseName}: speech identity`).toContain(expected);
  if (forbidden) { expect(result.uiText, `${caseName}: forbidden UI identity`).not.toContain(forbidden); expect(result.logs.join(' | '), `${caseName}: forbidden war log identity`).not.toContain(forbidden); expect(result.speechText, `${caseName}: forbidden speech identity`).not.toContain(forbidden); }
  expect(errors.pageErrors, `${caseName}: pageerror`).toEqual([]); expect(errors.consoleErrors, `${caseName}: console errors`).toEqual([]);
}

test.describe.configure({ mode: 'serial' });

test('01 - Hà Nội độc lập điều động Không quân', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setSource(page, 'ha_noi'); await page.evaluate(() => { Math.random = () => 0; triggerAirStrikeOrder(); }); await finishCase(page, '01-hanoi-doc-lap-khong-quan.png', 'BỘ TƯ LỆNH THỦ ĐÔ', null, 'air', 'ha_noi', errors); });
test('02 - Hải Phòng chiếm Hà Nội rồi điều động Không quân', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setCapturedBase(page, 'ha_noi'); await setSource(page, 'ha_noi'); await page.evaluate(() => { Math.random = () => 0.4; triggerAirStrikeOrder(); }); await finishCase(page, '02-hai-phong-kiem-soat-hanoi-khong-quan.png', 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)', 'BỘ TƯ LỆNH THỦ ĐÔ', 'air', 'ha_noi', errors); });
test('03 - TP.HCM độc lập điều động Hải quân', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setSource(page, 'tp_hcm'); await page.evaluate(() => { Math.random = () => 0; triggerNavyStrikeOrder(); }); await finishCase(page, '03-tphcm-doc-lap-hai-quan.png', 'Hạm đội TP. HCM', null, 'navy', 'tp_hcm', errors, false); });
test('04 - Hải Phòng chiếm TP.HCM rồi điều động Hải quân thủ công', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setCapturedBase(page, 'tp_hcm'); await setSource(page, 'tp_hcm'); await page.evaluate(() => { Math.random = () => 0.8; triggerNavyStrikeOrder(); }); await finishCase(page, '04-hai-phong-kiem-soat-tphcm-hai-quan.png', 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)', 'Hạm đội TP. HCM (Hải Phòng)', 'navy', 'tp_hcm', errors); const result = await snapshot(page); const mission = result.missionData.find(item => item.type === 'navy'); console.log(`CASE_04_DETAIL ${JSON.stringify({ srcProvId: mission?.srcProvId, commanderName: mission?.commanderName, zoneName: mission?.zoneName, speech: result.speech, warLogs: result.logs }, null, 2)}`); });
test('05 - Auto-War sử dụng căn cứ Hà Nội đã bị Hải Phòng chiếm', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setCapturedBase(page, 'ha_noi'); await page.evaluate(() => { const originalSetInterval = window.setInterval; const originalClearInterval = window.clearInterval; window.__e2eIntervals = []; window.setInterval = (callback, milliseconds) => { const handle = { callback, milliseconds }; window.__e2eIntervals.push(handle); return handle; }; window.clearInterval = () => {}; const values = [0, 0, 0, 0.8]; Math.random = () => values.length ? values.shift() : 0.8; toggleAuto(); matchHasStarted = true; battlePhase = 'battle'; window.isPreparationPhase = false; matchTimeRemaining = 420; lastAutoStrikeTime = 0; const callback = window.__e2eIntervals.find(item => item.milliseconds === 1400)?.callback; if (!callback) throw new Error('Không thu được callback Auto-War'); callback(); window.setInterval = originalSetInterval; window.clearInterval = originalClearInterval; }); await finishCase(page, '05-auto-war-hai-phong-kiem-soat-hanoi.png', 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)', 'BỘ TƯ LỆNH THỦ ĐÔ', 'air', 'ha_noi', errors, false); });
test('06 - Comment MB khi Hải Phòng đã chiếm Hà Nội', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setCapturedBase(page, 'ha_noi'); await page.evaluate(() => { Math.random = () => 0.4; handleAction({ user: 'E2E-COMMENT-MB', comment: '30 - 23 MB', type: 'comment' }); }); await finishCase(page, '06-comment-mb-hai-phong-kiem-soat-hanoi.png', 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)', 'BỘ TƯ LỆNH THỦ ĐÔ', 'air', 'ha_noi', errors); });
test('07 - Comment TC khi Hải Phòng đã chiếm TP.HCM', async ({ page }) => { const errors = installCapture(page); await openFreshBattle(page); await setCapturedBase(page, 'tp_hcm'); await page.evaluate(() => { Math.random = () => 0.8; handleAction({ user: 'E2E-COMMENT-TC', comment: '51 - 72 TC', type: 'comment' }); }); await finishCase(page, '07-comment-tc-hai-phong-kiem-soat-tphcm.png', 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)', 'Hạm đội TP. HCM (Hải Phòng)', 'navy', 'tp_hcm', errors); });






