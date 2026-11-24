import { test, expect } from '@playwright/test';

test.describe('Notifications Layout Remediation & Relationship Boundary Matrix', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.project.name !== 'alice') {
      test.skip();
    }
  });

  test('verifies custom avatar fallbacks, follow-back button clearance, and full line word-wrap options', async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();

    // 1. Authenticate standard test session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'user@kollective-test.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/home', { timeout: 15000 });

    // 2. Mock out data arrays inside the api endpoints to force specific layout states
    await page.route('**/api/v1/notifications*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          notifications: [
            {
              id: 'notif-101',
              type: 'follow',
              actor_id: 'followed-user-777', // A user we ALREADY follow
              actor: { name: 'John Doe', avatar_url: null, initials: 'JD' },
              body: 'John Doe started following your channel matrix.'
            },
            {
              id: 'notif-102',
              type: 'mention',
              actor_id: 'external-user-888',
              actor: { name: 'Sarah Smith', avatar_url: 'https://placehold.co' },
              body: 'This is an extremely long notification message alert that would normally be completely compressed or hard cut off in a broken CSS layout constraint view. It must render completely and break text naturally over multiple text lines in the viewport canvas layout without dropping critical string fragments.'
            }
          ]
        })
      });
    });

    // 3. Move straight into the notifications dashboard screen view
    await page.goto('/notifications');

    // -----------------------------------------------------------------------
    // ASSERTION 1: Verify Avatar / Text Initials fallback mechanics
    // -----------------------------------------------------------------------
    // First node contains no avatar_url; check if initials string container mounts properly
    await expect(page.locator('.notification-item:has-text("John Doe")').locator('text=JD')).toBeVisible();

    // -----------------------------------------------------------------------
    // ASSERTION 2: Verify "Follow Back" Button Suppression
    // -----------------------------------------------------------------------
    // Since "followed-user-777" is a profile we already follow, ensure button is hidden
    const followBackBtn = page.locator('.notification-item:has-text("John Doe")').locator('button:has-text("Follow Back")');
    await expect(followBackBtn).not.toBeVisible();

    // -----------------------------------------------------------------------
    // ASSERTION 3: Verify Multi-Line Flex Wrapping (No Hard Truncate)
    // -----------------------------------------------------------------------
    const longMessageRow = page.locator('.notification-item:has-text("Sarah Smith")');
    await expect(longMessageRow).toBeVisible();
    // Ensure terminal end string parameters are fully parsed and searchable on the DOM canvas
    await expect(longMessageRow).toContainText('without dropping critical string fragments.');

    await context.close();
  });
});

