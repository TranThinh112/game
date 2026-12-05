import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const artifactRoot = String.raw`C:\Users\Admin\Documents\ChatGPT\Game\e2e-artifacts\dời trụ sở`;
const runStamp = new Date().toISOString().replace(/[-:.TZ]/g, '');
const artifactDir = path.join(artifactRoot, `verification-2026-11-29-${runStamp}`);
fs.mkdirSync(artifactDir, { recursive: true });

function screenshotPath(name) {
  return path.join(artifactDir, name);
}

test.describe('Viewer binding after province conquest', () => {
  test('keeps support bound to the conquered province until the viewer changes it', async ({ page }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    await page.goto('/#/battle');
    await page.waitForFunction(() =>
      typeof resetNewMatch === 'function' &&
      typeof handleAction === 'function' &&
      typeof onProvinceConquered === 'function' &&
      Array.isArray(provinces) &&
      provinces.some(province => province.id === 'lam_dong') &&
      provinces.some(province => province.id === 'dak_lak') &&
      provinces.some(province => province.id === 'phu_yen')
    );

    const setup = await page.evaluate(() => {
      resetNewMatch(true);
      matchHasStarted = true;
      battlePhase = 'battle';
      window.isPreparationPhase = false;
      isVictoryTriggered = false;
      matchTimeRemaining = 600;

      const lamDong = provinces.find(province => province.id === 'lam_dong');
      const dakLak = provinces.find(province => province.id === 'dak_lak');
      const phuYen = provinces.find(province => province.id === 'phu_yen');
      return {
        lamDongHp: lamDong.hp,
        dakLakOwner: dakLak.ownerId,
        phuYenHp: phuYen.hp,
        phase: battlePhase,
        preparation: window.isPreparationPhase
      };
    });
    expect(setup.phase).toBe('battle');
    expect(setup.preparation).toBe(false);

    const before = await page.evaluate(() => {
      const lamDong = provinces.find(province => province.id === 'lam_dong');
      handleAction({
        userId: 'elim-gift-user',
        user: 'elim-gift-user',
        comment: 'Lâm Đồng',
        type: 'comment'
      });
      handleAction({
        userId: 'elim-gift-user',
        user: 'elim-gift-user',
        type: 'gift',
        giftName: 'Hoa hồng',
        giftEventId: 'elim-before-rose'
      });
      return {
        hp: lamDong.hp,
        binding: userProvinceMap.get('elim-gift-user'),
        rearSupport: rearSupport['elim-gift-user|lam_dong'] || null,
        matchingLabels: matchWarHistory
          .map(entry => entry.text)
          .filter(text => text.includes('Tiên phong Lâm Đồng'))
      };
    });
    await page.screenshot({ path: screenshotPath('01-before-elimination.png'), fullPage: true });

    expect(before.binding).toBe('lam_dong');
    expect(before.rearSupport?.provinceId).toBe('lam_dong');
    expect(before.rearSupport?.hp).toBe(150);
    expect(before.hp).toBe(setup.lamDongHp + 150);
    expect(before.matchingLabels).toEqual([]);

    const afterConquest = await page.evaluate(() => {
      const lamDong = provinces.find(province => province.id === 'lam_dong');
      const dakLak = provinces.find(province => province.id === 'dak_lak');
      onProvinceConquered(lamDong, dakLak, 'E2E');
      return {
        lamDongHp: lamDong.hp,
        lamDongOwner: lamDong.ownerId,
        binding: userProvinceMap.get('elim-gift-user'),
        rearSupport: rearSupport['elim-gift-user|lam_dong'] || null,
        matchingLabels: matchWarHistory
          .map(entry => entry.text)
          .filter(text => text.includes('Tiên phong Lâm Đồng'))
      };
    });
    await page.screenshot({ path: screenshotPath('02-after-conquest.png'), fullPage: true });

    expect(afterConquest.lamDongOwner).toBe('dak_lak');
    expect(afterConquest.lamDongHp).toBe(1000);
    expect(afterConquest.binding).toBe('lam_dong');
    expect(afterConquest.rearSupport?.provinceId).toBe('lam_dong');
    expect(afterConquest.rearSupport?.hp).toBe(150);
    expect(afterConquest.matchingLabels).toEqual([]);

    const afterStaleGift = await page.evaluate(() => {
      const lamDong = provinces.find(province => province.id === 'lam_dong');
      const hpBefore = lamDong.hp;
      handleAction({
        userId: 'elim-gift-user',
        user: 'elim-gift-user',
        type: 'gift',
        giftName: 'Hoa hồng',
        giftEventId: 'elim-after-rose'
      });
      return {
        hpBefore,
        hpAfter: lamDong.hp,
        binding: userProvinceMap.get('elim-gift-user'),
        rearSupport: rearSupport['elim-gift-user|lam_dong'] || null,
        matchingLabels: [
          ...matchWarHistory.map(entry => entry.text),
          document.body.innerText
        ].filter(text => text.includes('Tiên phong Lâm Đồng'))
      };
    });
    await page.screenshot({ path: screenshotPath('03-post-conquest-gift.png'), fullPage: true });

    expect(afterStaleGift.hpAfter).toBe(afterStaleGift.hpBefore + 100);
    expect(afterStaleGift.binding).toBe('lam_dong');
    expect(afterStaleGift.rearSupport?.provinceId).toBe('lam_dong');
    expect(afterStaleGift.rearSupport?.hp).toBe(250);
    expect(afterStaleGift.matchingLabels).toEqual([]);

    const rebound = await page.evaluate(() => {
      const phuYen = provinces.find(province => province.id === 'phu_yen');
      const hpBefore = phuYen.hp;
      handleAction({
        userId: 'elim-gift-user',
        user: 'elim-gift-user',
        comment: 'Phú Yên',
        type: 'comment'
      });
      const selected = userProvinceMap.get('elim-gift-user');
      const giftResult = handleAction({
        userId: 'elim-gift-user',
        user: 'elim-gift-user',
        type: 'gift',
        giftName: 'Hoa hồng',
        giftEventId: 'elim-rebound-rose'
      });
      return {
        hpBefore,
        hpAfter: phuYen.hp,
        selected,
        giftResult,
        rearSupport: rearSupport['elim-gift-user|phu_yen'] || null,
        lamDongSupport: rearSupport['elim-gift-user|lam_dong'] || null,
        matchingLabels: [
          ...matchWarHistory.map(entry => entry.text),
          document.body.innerText
        ].filter(text => text.includes('Tiên phong Lâm Đồng'))
      };
    });
    await page.screenshot({ path: screenshotPath('04-new-province-rebound.png'), fullPage: true });

    expect(rebound.selected).toBe('phu_yen');
    expect(rebound.hpAfter).toBe(rebound.hpBefore + 150);
    expect(rebound.rearSupport?.provinceId).toBe('phu_yen');
    expect(rebound.rearSupport?.hp).toBe(150);
    expect(rebound.lamDongSupport?.provinceId).toBe('lam_dong');
    expect(rebound.lamDongSupport?.hp).toBe(250);
    expect(rebound.matchingLabels).toEqual([]);
    expect(pageErrors).toEqual([]);

    console.log(JSON.stringify({
      artifactDir,
      setup,
      before,
      afterConquest,
      afterStaleGift,
      rebound,
      pageErrors,
      consoleErrors
    }, null, 2));
  });
});


