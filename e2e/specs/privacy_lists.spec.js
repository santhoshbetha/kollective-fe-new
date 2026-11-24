import { test, expect } from '@playwright/test';

test.describe('Privacy Sub-Panels: Blocked and Muted Relationship Lifecycle Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }, testInfo) => {
    if (testInfo.project.name !== 'alice') test.skip();
    // Authenticate a standard test session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'writer@kollective-test.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home', { timeout: 25000 });
  });

  // =========================================================================
  // MATRIX 1: BLOCKED PROFILES MODIFICATION
  // =========================================================================
  test('hydrates blocked accounts list and executes dynamic unblock relationship removal', async ({ page }) => {
    // Mock the backend blocks query list to return a blocked user row
    await page.route('**/api/v1/privacy/blocks', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          blocked_users: [{ id: 'troll-node-77', name: 'Attention Troll', handle: '@troll' }]
        })
      });
    });

    // Navigate straight to the Blocked Profiles settings route tab panel
    await page.goto('/settings?tab=blocked_profiles');
    await expect(page.locator('h2')).toContainText('Blocked Profiles');

    const blockedRow = page.locator('.blocked-user-row').filter({ hasText: 'Attention Troll' });
    await expect(blockedRow).toBeVisible();

    // Mock successful unblock deletion response
    await page.route('**/api/v1/privacy/blocks/troll-node-77', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true })
      });
    });

    // Trigger action item click to unblock the target account profile
    await page.locator('button:has-text("Unblock")').click();

    // ASSERTION: User element is evicted instantly from the dashboard view pane list
    await expect(blockedRow).not.toBeVisible();
  });

  // =========================================================================
  // MATRIX 2: MUTED PROFILES MODIFICATION
  // =========================================================================
  test('hydrates muted accounts list and executes dynamic unmute relationship removal', async ({ page }) => {
    // Mock the backend mutes query list to return a muted user row
    await page.route('**/api/v1/privacy/mutes', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          muted_users: [{ id: 'noisy-node-88', name: 'Noisy Broadcaster', handle: '@noisy' }]
        })
      });
    });

    // Navigate straight to the Muted Profiles settings route tab panel
    await page.goto('/settings?tab=muted_profiles');
    await expect(page.locator('h2')).toContainText('Muted Profiles');

    const mutedRow = page.locator('.muted-user-row').filter({ hasText: 'Noisy Broadcaster' });
    await expect(mutedRow).toBeVisible();

    // Mock successful unmute deletion response
    await page.route('**/api/v1/privacy/mutes/noisy-node-88', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true })
      });
    });

    // Trigger action item click to unmute the target account profile
    await page.locator('button:has-text("Unmute")').click();

    // ASSERTION: User element is evicted instantly from the dashboard view pane list
    await expect(mutedRow).not.toBeVisible();
  });
});

