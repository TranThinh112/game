import { test, expect } from '@playwright/test';

test('viewer support remains bound to a conquered province', async ({ page }) => {
  await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  const result = await page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'preparation';
    window.isPreparationPhase = true;
    isVictoryTriggered = false;
    matchTimeRemaining = 600;

    const viewer = 'province-support-user';
    const selected = provinces.find(p => p.id === 'lam_dong');
    const conqueror = provinces.find(p => p.id === 'dak_lak');
    const nextProvince = provinces.find(p => p.id === 'phu_yen');
    selected.hp = 1000;
    conqueror.hp = 1000;
    nextProvince.hp = 1000;

    handleAction({ userId: viewer, user: 'Province Support User', comment: 'Lâm Đồng', type: 'comment' });
    onProvinceConquered(selected, conqueror, 'E2E');
    const bindingAfterConquest = userProvinceMap.get(viewer);

    handleAction({ userId: viewer, user: 'Province Support User', type: 'gift', giftName: 'Hoa hong', giftEventId: 'after-conquest-rose' });
    const afterGift = {
      provinceHp: selected.hp,
      empireId: getEmpireId(selected),
      empireTotalHp: provinces.filter(p => getEmpireId(p) === getEmpireId(selected)).reduce((sum, p) => sum + (Number(p.hp) || 0), 0),
      binding: userProvinceMap.get(viewer)
    };

    handleAction({ userId: viewer, user: 'Province Support User', comment: 'Phú Yên', type: 'comment' });
    const bindingAfterSwitch = userProvinceMap.get(viewer);

    return { bindingAfterConquest, afterGift, bindingAfterSwitch, nextProvinceHp: nextProvince.hp };
  });

  expect(result.bindingAfterConquest).toBe('lam_dong');
  expect(result.afterGift).toEqual({
    provinceHp: 1100,
    empireId: 'dak_lak',
    empireTotalHp: 2100,
    binding: 'lam_dong'
  });
  expect(result.bindingAfterSwitch).toBe('phu_yen');
  expect(result.nextProvinceHp).toBe(1050);
});
