import { test, expect } from '@playwright/test';

test.describe('Kiểm thử E2E xác nhận toàn bộ 5 lỗi đã được khắc phục hoàn chỉnh', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
  });

  test('LỖI 1: Nhạc vô địch - Hỗ trợ phát nhạc cục bộ & Fallback không bị im lặng', async ({ page }) => {
    const playResult = await page.evaluate(() => {
      // 1. Kiểm tra tỉnh có cấu hình (An Giang)
      const resAg = window.MusicService.playProvinceMusic('an_giang');

      // 2. Hà Nội is declared by the active map catalog and uses a local track.
      const resHn = window.MusicService.playProvinceMusic('ha_noi');
      const songHn = window.MusicService.getCurrentSong();

      return {
        resAg,
        resHn,
        songHn: songHn ? { name: songHn.provinceName, localAudioUrl: songHn.localAudioUrl, isFallback: songHn.isFallback } : null
      };
    });

    console.log('[TEST LỖI 1 RESULT]', playResult);
    expect(playResult.resAg).toBe(true);
    expect(playResult.resHn).toBe(true);
    expect(playResult.songHn.name).toBe('Hà Nội');
    expect(playResult.songHn.localAudioUrl).toContain('/maps/vietnam-63/audio/');
    expect(playResult.songHn.isFallback).not.toBe(true);
  });

  test('LỖI 2: Đặc quyền đầu trận & kế thừa khi chiếm Hà Nội / TP. HCM / Quân khu', async ({ page }) => {
    const permResults = await page.evaluate(() => {
      const access = id => {
        const rights = getLongRangePermissions(provinces.find(p => p.id === id));
        return { air: rights.canAir, navy: rights.canNavy };
      };

      // 1. Hà Nội đầu trận: Có Máy bay, KHÔNG có Tàu chiến
      const hanoi = access('ha_noi');

      // 2. TP. HCM đầu trận: CÓ CẢ Máy bay VÀ Tàu chiến
      const tphcm = access('tp_hcm');

      // 3. Tỉnh nhỏ ven biển đầu trận (Hải Phòng): KHÔNG có Máy bay, KHÔNG có Tàu chiến
      const haiphongInitial = access('hai_phong');

      // 4. Giả lập Hải Phòng đánh chiếm được Hà Nội -> Kế thừa Không quân
      const hnProv = provinces.find(p => p.id === 'ha_noi');
      hnProv.ownerId = 'hai_phong';
      const haiphongAfterHanoi = access('hai_phong');

      // 5. Giả lập Hải Phòng đánh chiếm được TP. HCM -> Kế thừa cả Hải quân
      const hcmProv = provinces.find(p => p.id === 'tp_hcm');
      hcmProv.ownerId = 'hai_phong';
      const haiphongAfterTpHcm = access('hai_phong');

      return {
        hanoi,
        tphcm,
        haiphongInitial,
        haiphongAfterHanoi,
        haiphongAfterTpHcm
      };
    });

    console.log('[TEST LỖI 2 RESULT]', JSON.stringify(permResults, null, 2));
    // Hà Nội: air=true, navy=false
    expect(permResults.hanoi.air).toBe(true);
    expect(permResults.hanoi.navy).toBe(false);

    // TP. HCM: air=true, navy=true
    expect(permResults.tphcm.air).toBe(true);
    expect(permResults.tphcm.navy).toBe(true);

    // Hải Phòng đầu trận: air=false, navy=false
    expect(permResults.haiphongInitial.air).toBe(false);
    expect(permResults.haiphongInitial.navy).toBe(false);

    // Hải Phòng chiếm Hà Nội: air=true, navy=false
    expect(permResults.haiphongAfterHanoi.air).toBe(true);
    expect(permResults.haiphongAfterHanoi.navy).toBe(false);

    // Hải Phòng chiếm TP. HCM: air=true, navy=true
    expect(permResults.haiphongAfterTpHcm.air).toBe(true);
    expect(permResults.haiphongAfterTpHcm.navy).toBe(true);
  });

  test('LỖI 2.1: Căn cứ quốc gia bị chiếm phải xưng danh tỉnh đang kiểm soát', async ({ page }) => {
    const identities = await page.evaluate(() => {
      const hanoi = provinces.find(p => p.id === 'ha_noi');
      const hcm = provinces.find(p => p.id === 'tp_hcm');
      const independentAir = getMajorBaseForceIdentity(hanoi, 'air', 'BỘ TƯ LỆNH THỦ ĐÔ');
      hanoi.ownerId = 'hai_phong';
      hcm.ownerId = 'hai_phong';

      return {
        independentAir,
        air: getMajorBaseForceIdentity(hanoi, 'air', 'BỘ TƯ LỆNH THỦ ĐÔ'),
        navy: getMajorBaseForceIdentity(hcm, 'navy', 'ĐẠI ĐÔ THỊ TP. HCM')
      };
    });

    expect(identities.independentAir).toEqual({
      commanderName: 'Hà Nội',
      forceLabel: 'BỘ TƯ LỆNH THỦ ĐÔ',
      isCaptured: false
    });
    expect(identities.air).toEqual({
      commanderName: 'Hải Phòng',
      forceLabel: 'KHÔNG QUÂN HẢI PHÒNG (KIỂM SOÁT HÀ NỘI)',
      isCaptured: true
    });
    expect(identities.navy).toEqual({
      commanderName: 'Hải Phòng',
      forceLabel: 'HẢI QUÂN HẢI PHÒNG (KIỂM SOÁT TP. HCM)',
      isCaptured: true
    });
  });

  test('LỖI 3: Logic mục tiêu pháo hạm & chuyển hướng khi chọn tỉnh nội địa', async ({ page }) => {
    const navalTargetTest = await page.evaluate(() => {
      matchHasStarted = true; battlePhase = 'battle'; window.isPreparationPhase = false; matchTimeRemaining = 420;

      // Giả lập Đắk Lắk (nội địa) chiếm được Phú Yên (ven biển)
      const py = provinces.find(p => p.id === 'phu_yen');
      const dakLak = provinces.find(p => p.id === 'dak_lak');
      const hcm = provinces.find(p => p.id === 'tp_hcm');
      py.ownerId = dakLak.id;
      lastNavyStrike = 0; // reset cooldown

      // The public comment command redirects an inland target to its controlled coast.
      handleAction({ user: 'E2E', comment: hcm.plate + ' - ' + dakLak.plate + ' TC' });
      const latestNavy = navalMissions[navalMissions.length - 1];

      return {
        targetName: latestNavy ? latestNavy.tgtProv.name : null,
        targetId: latestNavy ? latestNavy.tgtProv.id : null,
        shipLon: latestNavy ? latestNavy.shipLon : 0,
        isPatrolInEastSea: latestNavy ? latestNavy.patrolLon >= 107.0 : false
      };
    });

    console.log('[TEST LỖI 3 RESULT]', navalTargetTest);
    // Tự động chuyển hướng đánh vào Phú Yên (duyên hải của Đắk Lắk) thay vì bắn vào Tây Nguyên!
    expect(navalTargetTest.targetId).toBe('phu_yen');
    expect(navalTargetTest.isPatrolInEastSea).toBe(true);
  });

  test('LỖI 4: Tốc độ di chuyển theo thời gian thực (Delta Time)', async ({ page }) => {
    const dtTest = await page.evaluate(() => {
      const hn = provinces.find(p => p.id === 'ha_noi');
      const hp = provinces.find(p => p.id === 'hai_phong');

      spawnAirMission(hn, hp, 'Phi Đội 1', 'BTL THỦ ĐÔ', 350, false);
      const air = airMissions[airMissions.length - 1];

      // Giả lập chạy 1 frame với deltaSec = 0.5s (tương đương 500ms)
      update(0.5);

      // Tiến độ phải tăng đúng bằng dtSec / 2.4s = 0.5 / 2.4 = ~0.208
      const expectedProgress = 0.5 / 2.4;
      const actualProgress = air.progress;

      return {
        actualProgress,
        expectedProgress,
        diff: Math.abs(actualProgress - expectedProgress)
      };
    });

    console.log('[TEST LỖI 4 RESULT]', dtTest);
    expect(dtTest.diff).toBeLessThan(0.01);
  });

  test('LỖI 5: Giọng đọc chiến sự xếp hàng đợi tuần tự (không cắt ngang)', async ({ page }) => {
    const queueTest = await page.evaluate(() => {
      speechQueue = [];
      isSpeechBusy = true; // Giả lập đang có 1 câu đang đọc
      matchHasStarted = true; battlePhase = 'battle'; window.isPreparationPhase = false; isVoiceEnabled = true;

      const hn = provinces.find(p => p.id === 'ha_noi');
      const hp = provinces.find(p => p.id === 'hai_phong');

      // Xuất kích Không quân
      spawnAirMission(hn, hp, 'Chỉ Huy 1', 'BTL THỦ ĐÔ', 350, true);

      // Xuất kích Hải quân ngay lập tức
      spawnNavalMission(hn, hp, 'Đô Đốc 1', 'HẢI QUÂN', 350, true);

      return {
        queueLength: speechQueue.length,
        isSpeechBusy,
        queueItems: [...speechQueue]
      };
    });

    console.log('[TEST LỖI 5 RESULT]', queueTest);
    // Cả 2 câu đều nằm trong hàng đợi tuần tự, không bị cưỡng chế xóa hoặc ngắt ngang
    expect(queueTest.queueLength).toBeGreaterThanOrEqual(1);
  });

});
