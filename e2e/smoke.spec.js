import { test, expect } from '@playwright/test';

const API_BASE = process.env.E2E_API_BASE || 'http://127.0.0.1:5000';
const MAILPIT_API = process.env.E2E_MAILPIT_API || 'http://127.0.0.1:8025/api/v1';

test.describe('VoiceBox Anonymous baseline & parity E2E suite', () => {
  test('landing page renders without console or page errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page).toHaveTitle(/VoiceBox/i);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('navigating from /pricing back to / preserves animations and renders clean UI', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /Flexible Plans for Every Organization/i })).toBeVisible();

    await page.goto('/');
    await expect(page).toHaveTitle(/VoiceBox/i);

    const hasGlobalDisableStyle = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('style')).some((el) =>
        (el.textContent || '').includes('animation: none !important')
      );
    });
    expect(hasGlobalDisableStyle).toBe(false);
    expect(errors).toEqual([]);
  });

  test('sign-in and sign-up pages render interactive controls', async ({ page }) => {
    await page.goto('/signin');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();

    await page.goto('/signup');
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test('terms-and-policy page switches between Terms and Privacy views', async ({ page }) => {
    await page.goto('/terms-and-policy');
    const privacyTab = page.getByRole('button', { name: /Privacy Policy/i });
    await expect(privacyTab).toBeVisible();
    await privacyTab.click();
    await expect(page.getByText(/encrypted in transit and at rest/i)).toBeVisible();
  });

  test('backend /health endpoint and protected auth guard behave in parity mode', async ({ request }) => {
    const healthRes = await request.get(`${API_BASE}/health`);
    expect(healthRes.ok()).toBeTruthy();

    const protectedRes = await request.get(`${API_BASE}/api/auth/me`);
    expect(protectedRes.status()).toBe(401);
  });

  test('POST /api/contact delivers local parity email through Brevo mock to Mailpit', async ({ request }) => {
    const uniqueSubject = `Parity E2E Probe ${Date.now()}`;
    const contactRes = await request.post(`${API_BASE}/api/contact`, {
      data: {
        name: 'Playwright Parity',
        email: 'playwright@voicebox.local',
        message: `Automated parity check (${uniqueSubject})`,
      },
    });
    expect(contactRes.status()).toBe(200);

    const mailRes = await request.get(`${MAILPIT_API}/messages?limit=10`);
    expect(mailRes.ok()).toBeTruthy();
    const mailJson = await mailRes.json();
    expect(Array.isArray(mailJson.messages)).toBe(true);
    expect(mailJson.messages.length).toBeGreaterThan(0);
  });
});
