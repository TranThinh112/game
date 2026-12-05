import { test, expect } from '@playwright/test';

test.describe('MB/TC latency and post-match voice behavior', () => {
  test('broadcasts MB/TC comments immediately instead of batching them', async ({ page }) => {
    await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
    const response = await page.request.post('/api/action', {
      data: {
        user: 'Latency E2E',
        comment: '51 - 23 MB',
        type: 'comment',
        sessionId: 'main-battle'
      }
    });
    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.queued).not.toBe(true);
    expect(body.immediate).toBe(true);
  });

  test('processes an Enter-style province comment immediately', async ({ page }) => {
    await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof sendAction === 'function' && typeof handleAction === 'function');
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      matchHasStarted = true;
      battlePhase = 'preparation';
      window.isPreparationPhase = true;
      isVictoryTriggered = false;
      matchTimeRemaining = 600;
      provinces.find(p => p.id === 'phu_tho').hp = 1000;
    });

    await page.locator('#sim-comment').fill('19');
    await page.evaluate(() => {
      window.__enterFetches = [];
      const originalFetch = window.fetch;
      window.fetch = (...args) => {
        window.__enterFetches.push(String(args[0]));
        return originalFetch(...args);
      };
    });
    await page.locator('#sim-comment').press('Enter');
    await page.waitForTimeout(500);
    await page.waitForFunction(() => provinces.find(p => p.id === 'phu_tho')?.hp === 1050);

    const fetches = await page.evaluate(() => window.__enterFetches);
    expect(fetches).toContain('/api/action');
    expect(await page.evaluate(() => provinces.find(p => p.id === 'phu_tho').hp)).toBe(1050);
  });

  test('keeps only the winning province voice after the match ends', async ({ page }) => {
    await page.goto('/#/battle', { waitUntil: 'domcontentloaded' });
    const result = await page.evaluate(() => {
      window.Audio = function FakeAudio(){
        this.play = () => Promise.resolve();
        this.pause = () => {};
      };
      resetNewMatch(true);
      matchHasStarted = true;
      battlePhase = 'battle';
      window.isPreparationPhase = false;
      isVictoryTriggered = false;

      const winner = provinces.find(p => p.id === 'ha_noi');
      winner.hp = 1800;
      triggerVictory(winner);
      const finishVictorySpeech = window._onVictorySpeechComplete;
      finishVictorySpeech();

      return {
        lastSpeech: lastSpokenText,
        queuedSpeech: speechQueue.slice(),
        victorySpeechFinished: window._victorySpeechFinished,
        hasPostMatchSummary: speechQueue.some(text => /HP cao nhất|trận đấu đã kết thúc|còn \d+ thế lực/i.test(text))
      };
    });

    expect(result.victorySpeechFinished).toBe(true);
    expect(result.queuedSpeech).toEqual([]);
    expect(result.hasPostMatchSummary).toBe(false);
  });
});
