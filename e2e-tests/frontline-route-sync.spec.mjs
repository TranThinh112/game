import { test, expect } from '@playwright/test';

async function openBattle(page) {
  await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() =>
    typeof resetNewMatch === 'function' &&
    typeof handleAction === 'function' &&
    typeof getFrontlineRoute === 'function' &&
    Array.isArray(provinces) &&
    provinces.length === 63
  );
}

function resetBattle(page) {
  return page.evaluate(() => {
    resetNewMatch(true);
    matchHasStarted = true;
    battlePhase = 'battle';
    window.isPreparationPhase = false;
    isVictoryTriggered = false;
    matchTimeRemaining = 600;
  });
}

test.describe('Frontline route resolution across conquered territories', () => {
  test('allows 72 to attack 49 through Đồng Nai', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const vungTau = provinces.find(p => p.id === 'ba_ria_vung_tau');
      const dongNai = provinces.find(p => p.id === 'dong_nai');
      const lamDong = provinces.find(p => p.id === 'lam_dong');
      dongNai.ownerId = vungTau.id;
      dongNai.ownerName = vungTau.name;
      lamDong.ownerId = lamDong.id;
      lamDong.ownerName = lamDong.name;
      const before = matchWarHistory.length;
      handleAction({
        userId: 'route-72-user',
        user: 'Route 72',
        comment: '72 - 49',
        type: 'comment'
      });
      return {
        route: getFrontlineRoute(vungTau, lamDong),
        logs: matchWarHistory.slice(before).map(entry => entry.text),
        units: units.map(unit => ({ origin: unit.originProvinceId, target: unit.targetProvId }))
      };
    });

    expect(result.route.launchSource?.id).toBe('dong_nai');
    expect(result.logs.some(text => text.includes('Phe 72 điều quân từ Đồng Nai tiến công [Lâm Đồng]'))).toBe(true);
    expect(result.logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('accepts direct 47 to 72 comment when the border color arrived before ownerId', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const requestPromise = page.waitForRequest(request => request.url().endsWith('/api/action') && request.method() === 'POST');
    const responsePromise = page.waitForResponse(response => response.url().endsWith('/api/action') && response.request().method() === 'POST');

    await page.evaluate(() => {
      const dakLak = provinces.find(p => p.id === 'dak_lak');
      const vungTau = provinces.find(p => p.id === 'ba_ria_vung_tau');
      const binhThuan = provinces.find(p => p.id === 'binh_thuan');
      // Reproduce the screenshot state: the border is visibly blue, but this
      // viewer has not received the matching ownerId yet.
      binhThuan.color = dakLak.color;
      binhThuan.zoneUnifiedColor = '';
      document.getElementById('sim-user').value = 'Direct 47 to 72';
      document.getElementById('sim-comment').value = '';
      window.__e2eRouteBeforeLogs = matchWarHistory.length;
      window.__e2eRouteTarget = vungTau.id;
    });

    await page.locator('#sim-comment').fill('47 - 72');
    await page.locator('#sim-comment').press('Enter');
    const request = await requestPromise;
    const response = await responsePromise;
    const payload = JSON.parse(request.postData());

    await page.waitForFunction(() => matchWarHistory.slice(window.__e2eRouteBeforeLogs).some(entry => entry.text.includes('Phe 47 điều quân từ Bình Thuận tiến công [Vũng Tàu]')));
    const logs = await page.evaluate(() => matchWarHistory.slice(window.__e2eRouteBeforeLogs).map(entry => entry.text));

    expect(response.status()).toBe(200);
    expect(payload.resolvedLaunchProvinceId).toBe('binh_thuan');
    expect(payload.resolvedEmpireId).toBe('dak_lak');
    expect(logs.some(text => text.includes('Phe 47 điều quân từ Bình Thuận tiến công [Vũng Tàu]'))).toBe(true);
    expect(logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('redirects 47 to the visible border territory of faction 77', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const dakLak = provinces.find(province => province.id === 'dak_lak');
      const binhDinh = provinces.find(province => province.id === 'binh_dinh');
      const phuYen = provinces.find(province => province.id === 'phu_yen');
      // The target faction color arrived before its ownership chain.
      phuYen.color = binhDinh.color;
      phuYen.zoneUnifiedColor = '';
      const before = matchWarHistory.length;
      handleAction({ userId: 'route-47-77-visible-border', user: 'Route 47 to 77', comment: '47 - 77', type: 'comment' });
      return {
        resolvedTarget: resolveFactionTargetProvince(dakLak, binhDinh)?.id,
        route: getFrontlineRoute(dakLak, phuYen),
        logs: matchWarHistory.slice(before).map(entry => entry.text)
      };
    });

    expect(result.resolvedTarget).toBe('phu_yen');
    expect(result.route.launchSource?.id).toBe('dak_lak');
    expect(result.logs.some(text => text.includes('Phe 47 điều quân từ Đắk Lắk tiến công [Phú Yên]'))).toBe(true);
    expect(result.logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('allows 51 to attack 84 through Bến Tre', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const tphcm = provinces.find(p => p.id === 'tp_hcm');
      const benTre = provinces.find(p => p.id === 'ben_tre');
      const traVinh = provinces.find(p => p.id === 'tra_vinh');
      benTre.ownerId = tphcm.id;
      benTre.ownerName = tphcm.name;
      traVinh.ownerId = traVinh.id;
      traVinh.ownerName = traVinh.name;
      const before = matchWarHistory.length;
      handleAction({
        userId: 'route-51-user',
        user: 'Route 51',
        comment: '51 - 84',
        type: 'comment'
      });
      return {
        route: getFrontlineRoute(tphcm, traVinh),
        logs: matchWarHistory.slice(before).map(entry => entry.text)
      };
    });

    expect(result.route.launchSource?.id).toBe('ben_tre');
    expect(result.logs.some(text => text.includes('Phe 51 điều quân từ Bến Tre tiến công [Trà Vinh]'))).toBe(true);
    expect(result.logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('allows 51 to attack 81 through a conquered Gia Lai border province', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const tphcm = provinces.find(p => p.id === 'tp_hcm');
      const konTum = provinces.find(p => p.id === 'kon_tum');
      const giaLai = provinces.find(p => p.id === 'gia_lai');
      konTum.ownerId = tphcm.id;
      konTum.ownerName = tphcm.name;
      giaLai.ownerId = giaLai.id;
      giaLai.ownerName = giaLai.name;
      const before = matchWarHistory.length;
      handleAction({
        userId: 'route-51-81-user',
        user: 'Route 51 to 81',
        comment: '51 - 81',
        type: 'comment'
      });
      return {
        route: getFrontlineRoute(tphcm, giaLai),
        logs: matchWarHistory.slice(before).map(entry => entry.text)
      };
    });

    expect(result.route.launchSource?.id).toBe('kon_tum');
    expect(result.logs.some(text => text.includes('Phe 51 điều quân từ Kon Tum tiến công [Gia Lai]'))).toBe(true);
    expect(result.logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('redirects 93 to the border territory of faction 51', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(async () => {
      const binhPhuoc = provinceByPlate('93');
      const tphcm = provinceByPlate('51');
      const binhDuong = provinceByPlate('61');
      if(!binhPhuoc || !tphcm || !binhDuong){
        throw new Error('Missing province fixture for plates 93, 51, or 61');
      }

      // 51 has conquered 61; 93 still attacks by naming faction 51.
      binhDuong.ownerId = tphcm.id;
      binhDuong.ownerName = tphcm.name;
      const before = matchWarHistory.length;
      handleAction({
        userId: 'route-93-51-user',
        user: 'Route 93 to 51',
        comment: '93 - 51',
        type: 'comment'
      });
      await new Promise(resolve => setTimeout(resolve, 200));

      return {
        source: binhPhuoc.id,
        requestedTarget: tphcm.id,
        resolvedTarget: resolveFactionTargetProvince(binhPhuoc, tphcm)?.id,
        route: getFrontlineRoute(binhPhuoc, binhDuong),
        logs: matchWarHistory.slice(before).map(entry => entry.text),
        units: units.map(unit => ({ origin: unit.originProvinceId, target: unit.targetProvId }))
      };
    });

    expect(result.source).toBe('binh_phuoc');
    expect(result.requestedTarget).toBe('tp_hcm');
    expect(result.resolvedTarget).toBe('binh_duong');
    expect(result.route.launchSource?.id).toBe('binh_phuoc');
    expect(result.logs.some(text => text.includes('Phe 93 điều quân từ Bình Phước tiến công [Bình Dương]'))).toBe(true);
    expect(result.logs.some(text => text.includes('đánh lãnh thổ giáp ranh của phe 51'))).toBe(true);
    expect(result.logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
    expect(result.units.some(unit => unit.origin === 'binh_phuoc' && unit.target === 'binh_duong')).toBe(true);
  });

  test('keeps a resolved 51 to 81 route through the local action relay', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(async () => {
      const konTum = provinces.find(p => p.id === 'kon_tum');
      const giaLai = provinces.find(p => p.id === 'gia_lai');
      // This page intentionally lags behind the sender and does not know
      // that Kon Tum belongs to TP. HCM yet.
      konTum.ownerId = konTum.id;
      konTum.ownerName = konTum.name;
      giaLai.ownerId = giaLai.id;
      giaLai.ownerName = giaLai.name;
      const before = matchWarHistory.length;
      const response = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: 'Relay 51 to 81',
          userId: 'relay-51-81-user',
          comment: '51 - 81',
          type: 'comment',
          resolvedLaunchProvinceId: 'kon_tum',
          resolvedEmpireId: 'tp_hcm'
        })
      });
      const body = await response.json();
      const deadline = Date.now() + 2000;
      while (Date.now() < deadline && !matchWarHistory.slice(before).some(entry => entry.text.includes('Kon Tum tiến công [Gia Lai]'))) {
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      return {
        status: response.status,
        body,
        logs: matchWarHistory.slice(before).map(entry => entry.text)
      };
    });

    expect(result.status).toBe(200);
    expect(result.body.immediate).toBe(true);
    expect(result.logs.some(text => text.includes('Phe 51 điều quân từ Kon Tum tiến công [Gia Lai]'))).toBe(true);
    expect(result.logs.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('still rejects a route with no owned border territory', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const before = matchWarHistory.length;
      handleAction({ userId: 'route-invalid-user', user: 'Invalid Route', comment: '51 - 84', type: 'comment' });
      return matchWarHistory.slice(before).map(entry => entry.text);
    });

    expect(result.some(text => text.includes('Trà Vinh không nằm trong phạm vi'))).toBe(true);
  });

  test('rejects a forged resolved route from a different empire', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const before = matchWarHistory.length;
      handleAction({
        userId: 'route-forged-user',
        user: 'Forged Route',
        comment: '51 - 84',
        type: 'comment',
        resolvedLaunchProvinceId: 'ben_tre',
        resolvedEmpireId: 'not-tp-hcm'
      });
      return matchWarHistory.slice(before).map(entry => entry.text);
    });

    expect(result.some(text => text.includes('Trà Vinh không nằm trong phạm vi'))).toBe(true);
    expect(result.some(text => text.includes('Phe 51 điều quân'))).toBe(false);
  });

  test('uses the recapturing empire color after a completed military zone is breached', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(() => {
      const hcm = provinces.find(province => province.id === 'tp_hcm');
      const dakLak = provinces.find(province => province.id === 'dak_lak');
      const recaptured = provinces.find(province => province.id === 'binh_thuan');
      provinces.filter(province => province.militaryZone === 'qk7').forEach(province => {
        province.ownerId = hcm.id;
        province.ownerName = hcm.name;
      });
      checkZoneCompletion(hcm);
      onProvinceConquered(recaptured, dakLak, 'E2E');
      return {
        owner: getEmpireId(recaptured),
        rawColor: recaptured.color,
        renderedColor: getDisplayedProvinceColor(recaptured),
        staleZoneColor: recaptured.zoneUnifiedColor,
        qk7Completed: completedZones.has('qk7')
      };
    });

    expect(result.owner).toBe('dak_lak');
    expect(result.renderedColor).toBe(result.rawColor);
    expect(result.renderedColor).not.toBe(result.staleZoneColor);
    expect(result.qk7Completed).toBe(true);
  });

  test('resolves a relocated 51 attack target to the active HQ at 70', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(async () => {
      const hcm = provinces.find(province => province.id === 'tp_hcm');
      const tayNinh = provinces.find(province => province.id === 'tay_ninh');
      const binhDuong = provinces.find(province => province.id === 'binh_duong');
      onProvinceConquered(tayNinh, hcm, 'E2E');
      onProvinceConquered(hcm, binhDuong, 'E2E');
      const target = provinceByPlate('51');
      const before = matchWarHistory.length;
      const oldCapitalHp = provinces.find(province => province.id === 'tp_hcm').hp;
      handleAction({
        userId: 'relocated-51-support-user',
        user: 'Relocated 51 Support',
        comment: '51',
        type: 'comment'
      });
      handleAction({
        userId: 'relocated-51-route-user',
        user: 'Relocated 51 Route',
        comment: '61 - 51',
        type: 'comment'
      });
      await new Promise(resolve => setTimeout(resolve, 200));
      return {
        targetId: target?.id,
        targetEmpire: target ? getEmpireId(target) : null,
        activeHqHp: target?.hp,
        oldCapitalHp,
        supportBinding: userProvinceMap.get('relocated-51-support-user'),
        logs: matchWarHistory.slice(before).map(entry => entry.text),
        units: units.map(unit => ({ origin: unit.originProvinceId, target: unit.targetProvId }))
      };
    });

    expect(result.targetId).toBe('tay_ninh');
    expect(result.targetEmpire).toBe('tay_ninh');
    expect(result.activeHqHp).toBe(1050);
    expect(result.oldCapitalHp).toBe(1500);
    expect(result.supportBinding).toBe('tay_ninh');
    expect(result.logs.some(text => text.includes('Phe 61 điều quân từ Bình Dương tiến công [Tây Ninh]'))).toBe(true);
    expect(result.logs.some(text => text.includes('CÙNG PHE'))).toBe(false);
    expect(result.units.some(unit => unit.origin === 'binh_duong' && unit.target === 'tay_ninh')).toBe(true);
  });

  test('damages Bình Dương when plate 70 is relocated there', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    await page.evaluate(() => {
      const hcm = provinces.find(province => province.id === 'tp_hcm');
      const tayNinh = provinces.find(province => province.id === 'tay_ninh');
      const binhDuong = provinces.find(province => province.id === 'binh_duong');
      binhDuong.ownerId = tayNinh.id;
      binhDuong.ownerName = tayNinh.name;
      binhDuong.color = tayNinh.color;
      onProvinceConquered(tayNinh, hcm, 'E2E');

      const activeHq = provinceByPlate('70');
      activeHq.hp = 1000;
      handleAction({
        userId: 'relocated-70-attack',
        user: 'Relocated 70 Attack',
        comment: '51 - 70',
        type: 'comment'
      });
    });

    await page.waitForFunction(() => {
      const activeHq = provinceByPlate('70');
      return activeHq?.id === 'binh_duong' && activeHq.hp < 1000;
    });

    const result = await page.evaluate(() => {
      const activeHq = provinceByPlate('70');
      return {
        targetId: activeHq?.id,
        carriedPlate: activeHq?.carriedPlate,
        carriedName: activeHq?.carriedName,
        hp: activeHq?.hp,
        logs: matchWarHistory.map(entry => entry.text),
        units: units.map(unit => ({ origin: unit.originProvinceId, province: unit.provinceId, target: unit.targetProvId }))
      };
    });

    expect(result.targetId).toBe('binh_duong');
    expect(result.carriedPlate).toBe('70');
    expect(result.carriedName).toBe('Tây Ninh');
    expect(result.hp).toBeLessThan(1000);
    expect(result.logs.some(text => text.includes('Phe 51 điều quân từ TP. HCM tiến công [Bình Dương]'))).toBe(true);
    expect(result.units.some(unit => unit.origin === 'tp_hcm' && unit.province === 'binh_duong')).toBe(true);
  });

  test('keeps the relocated faction target and rejects it when no border remains', async ({ page }) => {
    await openBattle(page);
    await resetBattle(page);

    const result = await page.evaluate(async () => {
      const hcm = provinceByPlate('51');
      const tayNinh = provinceByPlate('70');
      const vungTau = provinceByPlate('72');
      const binhDuong = provinceByPlate('61');
      const binhPhuoc = provinceByPlate('93');
      if(!hcm || !tayNinh || !vungTau || !binhDuong || !binhPhuoc){
        throw new Error('Missing province fixture for chained relocation');
      }

      onProvinceConquered(tayNinh, hcm, 'E2E');
      onProvinceConquered(vungTau, hcm, 'E2E');
      onProvinceConquered(binhDuong, binhPhuoc, 'E2E');
      onProvinceConquered(hcm, binhPhuoc, 'E2E');

      const firstHq = provinceByPlate('51');
      const firstBefore = matchWarHistory.length;
      handleAction({ userId: 'chain-route-1', user: 'Chain Route 1', comment: '93 - 51', type: 'comment' });
      await new Promise(resolve => setTimeout(resolve, 200));

      tayNinh._lastConqueredTime = 0;
      onProvinceConquered(tayNinh, binhPhuoc, 'E2E');
      const secondHq = provinceByPlate('51');
      const secondBefore = matchWarHistory.length;
      handleAction({ userId: 'chain-route-2', user: 'Chain Route 2', comment: '93 - 51', type: 'comment' });
      await new Promise(resolve => setTimeout(resolve, 200));

      return {
        firstHq: firstHq?.id,
        firstAttack: matchWarHistory.slice(firstBefore).map(entry => entry.text),
        secondHq: secondHq?.id,
        secondAttack: matchWarHistory.slice(secondBefore).map(entry => entry.text),
        remaining51: provinces.filter(province => getEmpireId(province) === secondHq?.id).map(province => province.id),
        target72Owner: vungTau.ownerId
      };
    });

    expect(result.firstHq).toBe('tay_ninh');
    expect(result.firstAttack.some(text => text.includes('tiến công [Tây Ninh]'))).toBe(true);
    expect(result.secondHq).toBe('ba_ria_vung_tau');
    expect(result.remaining51).toEqual(['ba_ria_vung_tau']);
    expect(result.target72Owner).toBe('ba_ria_vung_tau');
    expect(result.secondAttack.some(text => text.includes('Phe 93 điều quân từ TP. HCM tiến công [Vũng Tàu]'))).toBe(true);
    expect(result.secondAttack.some(text => text.includes('NGOÀI PHẠM VI'))).toBe(false);
  });

  test('applies relocation and elimination rules to every faction identity', async ({ page }) => {
    await openBattle(page);
    const result = await page.evaluate(() => {
      const aliases = new Set(['29', '30', '31', '32', '33']);
      const failures = [];
      const factionIds = provinces.map(province => province.id);

      for(const factionId of factionIds){
        resetNewMatch(true);
        matchHasStarted = true;
        battlePhase = 'battle';
        window.isPreparationPhase = false;
        isVictoryTriggered = false;

        const root = provinces.find(province => province.id === factionId);
        const neighbors = (VN_ADJACENCY[root.id] || [])
          .map(id => provinces.find(province => province.id === id))
          .filter(Boolean)
          .sort((left, right) => provinces.indexOf(left) - provinces.indexOf(right));
        const survivorOne = neighbors[0];
        const survivorTwo = provinces.find(province =>
          province.id !== root.id &&
          province.id !== survivorOne?.id &&
          provinces.indexOf(province) > provinces.indexOf(survivorOne)
        ) || provinces.find(province => province.id !== root.id && province.id !== survivorOne?.id);
        const source = provinces.find(province =>
          province.id !== root.id &&
          province.id !== survivorOne?.id &&
          province.id !== survivorTwo?.id &&
          !aliases.has(String(province.plate))
        );

        if(!root || !survivorOne || !survivorTwo || !source){
          failures.push({ factionId, reason: 'missing-fixture' });
          continue;
        }

        survivorOne.ownerId = root.id;
        survivorOne.ownerName = root.name;
        survivorTwo.ownerId = root.id;
        survivorTwo.ownerName = root.name;
        onProvinceConquered(root, source, 'E2E');
        const firstHq = provinceByPlate(root.plate);
        const attackLogStart = matchWarHistory.length;
        handleAction({
          userId: 'generic-route-' + factionId,
          user: 'Generic Route ' + factionId,
          comment: source.plate + ' - ' + root.plate,
          type: 'comment'
        });
        const attackLogs = matchWarHistory.slice(attackLogStart).map(entry => entry.text);
        onProvinceConquered(firstHq, source, 'E2E');
        const secondHq = provinceByPlate(root.plate);
        onProvinceConquered(secondHq, source, 'E2E');
        const postEliminationTarget = provinceByPlate(root.plate);

        const valid = firstHq?.id === survivorOne.id &&
          secondHq?.id === survivorTwo.id &&
          postEliminationTarget?.id === root.id &&
          attackLogs.some(text => text.includes('tiến công [')) &&
          !attackLogs.some(text => text.includes('NGOÀI PHẠM VI'));
        if(!valid){
          failures.push({
            factionId,
            firstHq: firstHq?.id,
            expectedFirstHq: survivorOne.id,
            secondHq: secondHq?.id,
            expectedSecondHq: survivorTwo.id,
            plateAfterElimination: postEliminationTarget?.id || null,
            attackLogs
          });
        }
      }

      return { checked: factionIds.length, failures };
    });

    expect(result.checked).toBe(63);
    expect(result.failures).toEqual([]);
  });
});
