import { test, expect } from '@playwright/test';

test('vinh danh toàn bộ hậu phương khi Hà Giang chiến thắng', async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Permissions policy violation: compute-pressure')) {
      consoleErrors.push(message.text());
    }
  });

  await page.goto('/#/battle/vietnam_63', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (
    typeof handleAction === 'function' &&
    typeof resetNewMatch === 'function' &&
    typeof testProvinceVictory === 'function' &&
    Array.isArray(provinces) &&
    typeof rearSupport !== 'undefined'
  ));

  await page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'preparation';
    window.isPreparationPhase = true;
    matchTimeRemaining = 540;
  });

  await page.evaluate(() => {
    const contribution = (user, count) => {
      for (let i = 0; i < count; i += 1) {
        handleAction({ user, comment: 'Hà Giang', provinceId: 'ha_giang', type: 'comment' });
      }
    };
    contribution('Nam', 2);       // 2 x 50 = 100 HP
    contribution('Tú', 64);       // 64 x 50 = 3200 HP
    for (const user of ['An', 'Bình', 'Lan', 'Minh', 'Vy']) contribution(user, 4); // 200 HP each
    updateLeaderboard();
  });

  const beforeVictory = await page.evaluate(() => ({
    rearTop5Text: document.querySelector('#map-rear5-body')?.innerText || '',
    support: Object.values(rearSupport).filter(item => item.provinceId === 'ha_giang').map(item => ({ viewer: item.viewer, hp: item.hp }))
  }));
  expect(beforeVictory.rearTop5Text).not.toContain('Nam');
  expect(beforeVictory.support).toEqual(expect.arrayContaining([
    { viewer: 'Nam', hp: 100 },
    { viewer: 'Tú', hp: 3200 }
  ]));

  await page.evaluate(() => testProvinceVictory('ha_giang'));
  await page.locator('.victory-rear-support').waitFor({ state: 'visible', timeout: 10000 });
  await expect(page.locator('.victory-rear-support-title')).toContainText('HẬU PHƯƠNG VỮNG CHẮC');

  const popup = page.locator('.victory-rear-support');
  const popupText = await popup.innerText();
  expect(popupText).toContain('Nam');
  expect(popupText).toContain('Tú');
  expect(popupText).toContain('+100 HP');
  expect(popupText).toContain('+3200 HP');
  expect(popupText).not.toMatch(/undefined|NaN/);

  const popupData = await page.evaluate(() => {
    const list = document.querySelector('.victory-rear-support-list');
    const rows = [...document.querySelectorAll('.victory-rear-support-item')].map(row => ({
      text: row.innerText,
      hp: Number(row.querySelector('b')?.textContent?.replace(/[^0-9]/g, '') || 0),
      hasAvatar: Boolean(row.querySelector('.victory-rear-support-avatar'))
    }));
    const box = document.querySelector('.victory-box')?.getBoundingClientRect();
    return {
      rows,
      listMaxHeight: getComputedStyle(list).maxHeight,
      listOverflowY: getComputedStyle(list).overflowY,
      listScrolls: list.scrollHeight > list.clientHeight,
      viewportVisible: Boolean(box && box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth)
    };
  });
  expect(popupData.rows.some(row => row.text.includes('Nam') && row.hp === 100 && row.hasAvatar)).toBe(true);
  expect(popupData.rows.some(row => row.text.includes('Tú') && row.hp === 3200 && row.hasAvatar)).toBe(true);
  expect(popupData.rows.map(row => row.hp)).toEqual([...popupData.rows.map(row => row.hp)].sort((a, b) => b - a));
  expect(popupData.listMaxHeight).not.toBe('none');
  expect(popupData.listOverflowY).toBe('auto');
  expect(popupData.listScrolls).toBe(true);
  expect(popupData.viewportVisible).toBe(true);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);

  await page.evaluate(() => resetNewMatch(true));
  await expect(page.locator('#victory-modal')).not.toHaveClass(/active/);
  const afterReset = await page.evaluate(() => ({
    supportCount: Object.keys(rearSupport).length,
    rearTop5Text: document.querySelector('#map-rear5-body')?.innerText || '',
    popupText: document.querySelector('.victory-rear-support')?.innerText || ''
  }));
  expect(afterReset.supportCount).toBe(0);
  expect(afterReset.rearTop5Text).not.toContain('Nam');
  expect(afterReset.rearTop5Text).not.toContain('Tú');
  expect(afterReset.popupText).not.toContain('Nam');
  expect(afterReset.popupText).not.toContain('Tú');

  await page.evaluate(() => {
    matchHasStarted = true;
    battlePhase = 'preparation';
    window.isPreparationPhase = true;
    handleAction({ user: 'NguoiMoi', comment: 'Hà Giang', provinceId: 'ha_giang', type: 'comment' });
  });
  const newMatchData = await page.evaluate(() => ({
    support: Object.values(rearSupport).map(item => item.viewer),
    top5Text: document.querySelector('#map-rear5-body')?.innerText || ''
  }));
  expect(newMatchData.support).toEqual(['NguoiMoi']);
  expect(newMatchData.top5Text).toContain('+50 HP');
  expect(newMatchData.top5Text).not.toContain('Nam');
  expect(newMatchData.top5Text).not.toContain('Tú');

  console.log(JSON.stringify({ beforeVictory, popupData, afterReset, newMatchData }, null, 2));
});
