import { test, expect } from "@playwright/test";

test.describe("Cửa sổ nhận comment điều khiển", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/battle");
    await page.waitForTimeout(1000);
    await page.evaluate(() => resetNewMatch(true));
  });

  test("từ chối comment điều khiển trước khi bắt đầu đếm ngược", async ({ page }) => {
    const result = await page.evaluate(() => {
      const province = provinces.find(item => item.plate === "19");
      province.hp = 1000;
      matchHasStarted = false;
      battlePhase = "idle";
      window.isPreparationPhase = false;
      matchTimeRemaining = 10 * 60;
      isVictoryTriggered = false;

      const response = handleAction({ user: "ViewerBeforeStart", comment: "19" });
      return { response, hp: province.hp };
    });

    expect(result.response).toEqual({ accepted: false, reason: "match-not-started" });
    expect(result.hp).toBe(1000);
  });

  test("tiếp tục nhận hỗ trợ trong giai đoạn chuẩn bị", async ({ page }) => {
    const result = await page.evaluate(() => {
      const province = provinces.find(item => item.plate === "19");
      province.hp = 1000;
      matchHasStarted = true;
      battlePhase = "preparation";
      window.isPreparationPhase = true;
      matchTimeRemaining = 10 * 60;
      isVictoryTriggered = false;

      const response = handleAction({ user: "ViewerPreparation", comment: "19" });
      return { response, hp: province.hp };
    });

    expect(result.response).toBeUndefined();
    expect(result.hp).toBe(1050);
  });

  test("nhận lệnh TC dù TikTok nối liền hậu tố với biển số", async ({ page }) => {
    const result = await page.evaluate(() => {
      matchHasStarted = true;
      battlePhase = "battle";
      window.isPreparationPhase = false;
      matchTimeRemaining = 178;
      isVictoryTriggered = false;

      const before = matchWarHistory.length;
      handleAction({ user: "ViewerNavyNoSpace", comment: "51 - 84tc", type: "comment" });
      return {
        logs: matchWarHistory.slice(before).map(item => item.text),
        navalTargets: navalMissions.map(mission => mission.tgtProv?.id || null)
      };
    });

    expect(result.logs.some(text => text.includes("HẢI QUÂN") && text.includes("Trà Vinh"))).toBe(true);
    expect(result.navalTargets).toContain("tra_vinh");
  });

  test("vẫn nhận comment thường sau mốc 3 phút giao tranh", async ({ page }) => {
    const result = await page.evaluate(() => {
      const province = provinces.find(item => item.plate === "19");
      province.hp = 1000;
      matchHasStarted = true;
      battlePhase = "battle";
      window.isPreparationPhase = false;
      matchTimeRemaining = 300;
      isVictoryTriggered = false;
      isMatchPaused = false;
      window.isMatchPaused = false;

      const response = handleAction({ user: "ViewerAtThreeMinutes", comment: "19", type: "comment" });
      return { response, open: isGameActionWindowOpen(), hp: province.hp };
    });

    expect(result.response).toBeUndefined();
    expect(result.open).toBe(true);
    expect(result.hp).toBe(1050);
  });

  test("từ chối comment và quà tặng khi hết thời gian trận", async ({ page }) => {
    const result = await page.evaluate(() => {
      const province = provinces.find(item => item.plate === "19");
      province.hp = 1000;
      matchHasStarted = true;
      battlePhase = "battle";
      window.isPreparationPhase = false;
      matchTimeRemaining = 0;
      isVictoryTriggered = false;

      const commentResponse = handleAction({ user: "ViewerAfterTimer", comment: "19" });
      const giftResponse = handleAction({
        type: "gift",
        giftValue: 500,
        user: "DonatorAfterTimer",
        provinceId: province.id,
        sourceProvinceId: province.id
      });
      return { commentResponse, giftResponse, hp: province.hp };
    });

    expect(result.commentResponse).toEqual({ accepted: false, reason: "match-ended" });
    expect(result.giftResponse).toEqual({ accepted: false, reason: "match-ended" });
    expect(result.hp).toBe(1000);
  });

  test("từ chối comment khi trận đã kết thúc bằng chiến thắng", async ({ page }) => {
    const result = await page.evaluate(() => {
      const province = provinces.find(item => item.plate === "19");
      province.hp = 1000;
      matchHasStarted = true;
      battlePhase = "battle";
      window.isPreparationPhase = false;
      matchTimeRemaining = 300;
      isVictoryTriggered = true;

      const response = handleAction({ user: "ViewerAfterVictory", comment: "Phú Thọ" });
      return { response, hp: province.hp };
    });

    expect(result.response).toEqual({ accepted: false, reason: "match-ended" });
    expect(result.hp).toBe(1000);
  });
});
