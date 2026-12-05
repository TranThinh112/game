import { test, expect } from '@playwright/test';

async function openActiveMatch(page) {
  await page.goto('/#/battle');
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    matchHasStarted = true;
    battlePhase = 'preparation';
    window.isPreparationPhase = true;
    isVictoryTriggered = false;
    matchTimeRemaining = 600;
  });
}

test.describe('Gift routing - Hoa hong va Tha tim', () => {
  test('1. Hoa hong cong dung 100 HP cho tinh da chon', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-1', user: 'User 1', comment: '19', type: 'comment' });
      handleAction({ userId: 'gift-user-1', user: 'User 1', type: 'gift', giftName: 'Hoa hong', giftEventId: 'rose-1' });
      return { name: province.name, hp: province.hp };
    });
    expect(result).toEqual({ name: 'Phú Thọ', hp: 1150 });
  });

  test('2. Tha tim cong dung 150 HP cho tinh da chon', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '65');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-2', user: 'User 2', comment: '65', type: 'comment' });
      handleAction({ userId: 'gift-user-2', user: 'User 2', type: 'gift', giftName: 'Tha tim', giftEventId: 'heart-1' });
      return { name: province.name, hp: province.hp };
    });
    expect(result).toEqual({ name: 'Cần Thơ', hp: 1200 });
  });

  test('3. Qua truoc khi chon tinh duoc dua vao hang cho', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-3', user: 'User 3', type: 'gift', giftName: 'Hoa hong', giftEventId: 'pending-1' });
      return { hp: province.hp, pending: pendingGiftEvents.get('gift-user-3')?.length || 0 };
    });
    expect(result).toEqual({ hp: 1000, pending: 1 });
  });

  test('4. Qua cho truoc duoc ap dung sau khi user chon tinh', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-4', user: 'User 4', type: 'gift', giftName: 'Hoa hong', giftEventId: 'pending-2' });
      handleAction({ userId: 'gift-user-4', user: 'User 4', comment: '19', type: 'comment' });
      return { hp: province.hp, pending: pendingGiftEvents.get('gift-user-4')?.length || 0 };
    });
    expect(result).toEqual({ hp: 1150, pending: 0 });
  });

  test('5. Doi tinh ung ho thi qua tiep theo vao tinh moi', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const oldProvince = provinces.find(p => p.plate === '19');
      const newProvince = provinces.find(p => p.plate === '65');
      oldProvince.hp = 1000;
      newProvince.hp = 1000;
      handleAction({ userId: 'gift-user-5', user: 'User 5', comment: '19', type: 'comment' });
      handleAction({ userId: 'gift-user-5', user: 'User 5', type: 'gift', giftName: 'Hoa hong', giftEventId: 'switch-1' });
      handleAction({ userId: 'gift-user-5', user: 'User 5', comment: '65', type: 'comment' });
      handleAction({ userId: 'gift-user-5', user: 'User 5', type: 'gift', giftName: 'Tha tim', giftEventId: 'switch-2' });
      return { oldHp: oldProvince.hp, newHp: newProvince.hp, bound: userProvinceMap.get('gift-user-5') };
    });
    expect(result).toEqual({ oldHp: 1150, newHp: 1200, bound: 'can_tho' });
  });

  test('6. Mot giftEventId chi cong HP mot lan', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-6', user: 'User 6', comment: '19', type: 'comment' });
      handleAction({ userId: 'gift-user-6', user: 'User 6', type: 'gift', giftName: 'Tha tim', giftEventId: 'duplicate-1' });
      handleAction({ userId: 'gift-user-6', user: 'User 6', type: 'gift', giftName: 'Tha tim', giftEventId: 'duplicate-1' });
      return province.hp;
    });
    expect(result).toBe(1200);
  });

  test('7. Qua khong ro ten bi bo qua va qua ngoai cua so tran bi tu choi', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      const unsupported = handleAction({ userId: 'gift-user-7', user: 'User 7', type: 'gift', giftName: 'Gift khac', giftEventId: 'unsupported-1' });
      isVictoryTriggered = true;
      const ended = handleAction({ userId: 'gift-user-7', user: 'User 7', type: 'gift', giftName: 'Hoa hong', giftEventId: 'ended-1' });
      return { hp: province.hp, unsupported, ended };
    });
    expect(result.hp).toBe(1000);
    expect(result.unsupported.reason).toBe('unsupported-gift');
    expect(result.ended.reason).toBe('match-ended');
  });

  test('8. Qua pending chi co mot log ap dung va co HP truoc sau', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-8', user: 'User 8', type: 'gift', giftName: 'Hoa hong', giftEventId: 'pending-regression-1' });
      handleAction({ userId: 'gift-user-8', user: 'User 8', comment: '19', type: 'comment' });
      const logs = matchWarHistory.map(item => item.text);
      return {
        hp: province.hp,
        applied: logs.filter(text => text.includes('[GIFT_APPLIED]') && text.includes('event=pending-regression-1')).length,
        resolved: logs.filter(text => text.includes('[GIFT_PENDING_RESOLVED]') && text.includes('event=pending-regression-1')).length,
        hasTransition: logs.some(text => text.includes('1000 -> 1100 HP'))
      };
    });
    expect(result).toEqual({ hp: 1150, applied: 1, resolved: 1, hasTransition: true });
  });

  test('9. Bien so 29 duoc nhan dien la Ha Noi', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.id === 'ha_noi');
      province.hp = 1500;
      handleAction({ userId: 'plate-29-user', user: 'Plate 29', comment: '29', type: 'comment' });
      return { provinceId: userProvinceMap.get('plate-29-user'), hp: province.hp };
    });
    expect(result).toEqual({ provinceId: 'ha_noi', hp: 1550 });
  });

  test('10. Streak gift duoc tinh theo so luong nhung chi xu ly mot event', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.plate === '19');
      province.hp = 1000;
      handleAction({ userId: 'gift-user-10', user: 'User 10', comment: '19', type: 'comment' });
      handleAction({ userId: 'gift-user-10', user: 'User 10', type: 'gift', giftName: 'Hoa hong', giftCount: 3, giftEventId: 'streak-regression-1' });
      handleAction({ userId: 'gift-user-10', user: 'User 10', type: 'gift', giftName: 'Hoa hong', giftCount: 3, giftEventId: 'streak-regression-1' });
      return province.hp;
    });
    expect(result).toBe(1350);
  });
  test('11. Log gift va comment co day du key HP', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.id === 'ha_noi');
      province.hp = 1500;
      handleAction({ userId: 'gift-user-11', user: 'User 11', comment: '29', type: 'comment' });
      handleAction({ userId: 'gift-user-11', user: 'User 11', type: 'gift', giftName: 'Hoa hong', giftEventId: 'explicit-log-11' });
      const logs = matchWarHistory.map(item => item.text);
      return {
        hp: province.hp,
        commentLog: logs.find(text => text.includes('[COMMENT_HP]')) || '',
        giftLog: logs.find(text => text.includes('[GIFT_APPLIED]')) || ''
      };
    });
    for (const key of ['provinceId=', 'amount=', 'hpBefore=', 'hpAfter=']) {
      expect(result.commentLog).toContain(key);
      expect(result.giftLog).toContain(key);
    }
    expect(result.hp).toBe(1650);
  });

  test('12. Streak trung gian khong cong HP', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const province = provinces.find(p => p.id === 'ha_noi');
      province.hp = 1500;
      const before = province.hp;
      const pending = handleAction({
        userId: 'gift-user-12',
        user: 'User 12',
        type: 'gift',
        giftName: 'Hoa hong',
        giftType: 1,
        repeatEnd: false,
        giftCount: 1,
        giftEventId: 'intermediate-12'
      });
      return { before, after: province.hp, pending };
    });
    expect(result.after).toBe(result.before);
    expect(result.pending).toEqual({ accepted: true, pending: true, reason: 'gift-streak-in-progress' });
  });

  test('13. Comment va gift van vao 51 sau khi 93 chiem va tinh vao tong HP 93', async ({ page }) => {
    await openActiveMatch(page);
    const result = await page.evaluate(() => {
      const tpHcm = provinces.find(p => p.id === 'tp_hcm');
      const binhPhuoc = provinces.find(p => p.id === 'binh_phuoc');
      tpHcm.hp = 1500;
      handleAction({ userId: 'captured-gift-user', user: 'Captured Gift User', comment: '51', type: 'comment' });
      onProvinceConquered(tpHcm, binhPhuoc, 'E2E');
      const beforeCommentAfterConquest = tpHcm.hp;
      handleAction({ userId: 'captured-gift-user', user: 'Captured Gift User', comment: '51', type: 'comment' });
      const beforeGift = tpHcm.hp;
      handleAction({ userId: 'captured-gift-user', user: 'Captured Gift User', type: 'gift', giftName: 'Hoa hong', giftEventId: 'captured-after-conquest' });
      return {
        beforeCommentAfterConquest,
        beforeGift,
        afterGift: tpHcm.hp,
        owner: getEmpireId(tpHcm),
        binding: userProvinceMap.get('captured-gift-user'),
        totalHp: provinces.filter(province => getEmpireId(province) === 'binh_phuoc').reduce((sum, province) => sum + province.hp, 0),
        rearSupport: rearSupport['Captured Gift User|tp_hcm']?.hp || 0
      };
    });

    expect(result.beforeCommentAfterConquest).toBe(1500);
    expect(result.beforeGift).toBe(1550);
    expect(result.afterGift).toBe(1650);
    expect(result.owner).toBe('binh_phuoc');
    expect(result.binding).toBe('tp_hcm');
    expect(result.totalHp).toBe(2650);
    expect(result.rearSupport).toBe(200);
  });

});
