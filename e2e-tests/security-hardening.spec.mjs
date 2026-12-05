import { test, expect } from '@playwright/test';

test.describe('Security hardening', () => {
  test('renders live-chat input as text instead of executable markup', async ({ page }) => {
    await page.goto('/#/battle', { waitUntil: 'networkidle' });

    const result = await page.evaluate(() => {
      const payload = '<img src=x onerror="window.__chatXss = true">';
      window.__chatXss = false;
      handleAction({ user: payload, comment: payload, type: 'comment' });
      const message = document.querySelector('#viewer-comment-stream .msg:last-child');
      return {
        hasImage: Boolean(message?.querySelector('img')),
        text: message?.textContent || '',
        executed: window.__chatXss
      };
    });

    expect(result.hasImage).toBe(false);
    expect(result.executed).toBe(false);
    expect(result.text).toContain('<img src=x');
  });

  test('sets defensive headers and rejects oversized API payloads', async ({ request }) => {
    const home = await request.get('/');
    expect(home.headers()['x-powered-by']).toBeUndefined();
    expect(home.headers()['x-content-type-options']).toBe('nosniff');
    expect(home.headers()['referrer-policy']).toBe('same-origin');

    const tooLongTts = await request.get('/api/tts?text=' + 'a'.repeat(2049));
    expect(tooLongTts.status()).toBe(413);

    const tooLargeAction = await request.post('/api/action', {
      data: { user: 'a'.repeat(33000) }
    });
    expect(tooLargeAction.status()).toBe(413);
  });

  test('does not expose server source through encoded static traversal', async ({ request }) => {
    const response = await request.get('/maps/vietnam-63/%2e%2e/%2e%2e/%2e%2e/server.js');
    expect(response.status()).not.toBe(200);
  });
});
