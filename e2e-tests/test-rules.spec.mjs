import { test, expect } from '@playwright/test';

test.describe('Kiểm thử quy tắc đặc quyền điều động Tàu & Máy bay theo yêu cầu', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
  });

  test('Kiểm tra quyền điều động đầu trận (Hà Nội, TP.HCM, Tỉnh ven biển nhỏ)', async ({ page }) => {
    const permissions = await page.evaluate(() => {
      const access = id => {
        const province = provinces.find(p => p.id === id);
        const rights = getLongRangePermissions(province);
        return { airVisible: rights.canAir, navyVisible: rights.canNavy };
      };

      // 1. Kiểm tra Hà Nội
      const hanoi = access('ha_noi');

      // 2. Kiểm tra TP. Hồ Chí Minh
      const tphcm = access('tp_hcm');

      // 3. Kiểm tra các tỉnh nhỏ ven biển đầu trận (ví dụ: Hải Phòng, Đà Nẵng, Khánh Hòa, Cà Mau)
      const coastalSamples = ['hai_phong', 'da_nang', 'khanh_hoa', 'ca_mau'];
      const smallCoastalResults = {};
      coastalSamples.forEach(id => {
        smallCoastalResults[id] = access(id);
      });

      // 4. Kiểm tra tỉnh nhỏ nội địa (ví dụ: Thái Nguyên, Tuyên Quang, Gia Lai)
      const inlandSamples = ['thai_nguyen', 'tuyen_quang', 'gia_lai'];
      const inlandResults = {};
      inlandSamples.forEach(id => {
        inlandResults[id] = access(id);
      });

      return {
        hanoi,
        tphcm,
        smallCoastalResults,
        inlandResults
      };
    });

    console.log('[E2E TEST PERMISSIONS]', JSON.stringify(permissions, null, 2));

    // Theo yêu cầu của bạn:
    // - Hà Nội đầu trận: CÓ máy bay, KHÔNG CÓ tàu chiến
    expect(permissions.hanoi.airVisible).toBe(true);
    expect(permissions.hanoi.navyVisible).toBe(false);

    // - TP. HCM đầu trận: CÓ tàu chiến
    expect(permissions.tphcm.navyVisible).toBe(true);

    // - Các tỉnh nhỏ ven biển đầu trận: KHÔNG ĐƯỢC PHÉP CÓ TÀU CHIẾN KHI CHƯA LÊN NẮM QUÂN KHU!
    console.log('Hiện trạng Hải Phòng có tàu không?:', permissions.smallCoastalResults.hai_phong.navyVisible);
    expect(Object.values(permissions.smallCoastalResults).every(rights => !rights.airVisible && !rights.navyVisible)).toBe(true);
    expect(Object.values(permissions.inlandResults).every(rights => !rights.airVisible && !rights.navyVisible)).toBe(true);
  });

});
