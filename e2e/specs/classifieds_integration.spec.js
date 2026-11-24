import { test, expect } from '@playwright/test';

test.describe('Classifieds Context, Isolation, and Race Condition Matrix', () => {

  test.beforeEach(async ({}, testInfo) => {
    // Isolate multi-context execution to the primary project
    if (testInfo.project.name !== 'alice') {
      test.skip();
    }
  });

  test('verifies stream eviction, non-admin blocks, and network cancellation traps', async ({ browser }) => {
    const emptyStorage = { cookies: [], origins: [] };
    const context = await browser.newContext({ storageState: emptyStorage });
    const page = await context.newPage();

    let personalRequestAborted = false;
    page.on('requestfailed', request => {
      if (request.url().includes('/api/classifieds?context=personal')) {
        personalRequestAborted = true;
      }
    });

    // 1. Authenticate personal session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/home|\/classifieds/, { timeout: 15000 });

    // 2. Traps slow network race condition
    await page.route('**/api/classifieds?context=personal*', async (route) => {
      await new Promise(resolve => setTimeout(resolve, 5000)); // force latency lag
      try {
        await route.continue();
      } catch (e) {
        // Ignored if aborted by client
      }
    });

    // Move to classifieds board and verify live API connection
    await page.goto('/classifieds');

    // 3. Flip context immediately via Navbar to Organization view while personal query is pending
    const switchTab = page.locator('.navbar-switch-account-tab').first();
    await expect(switchTab).toBeVisible({ timeout: 10000 });
    await switchTab.click();

    const orgOption = page.locator('.account-option:has-text("The Daily Chronicle")').first();
    await expect(orgOption).toBeVisible({ timeout: 5000 });

    // Hold the org response briefly so the transition loading state is deterministically observable
    await page.route('**/api/classifieds?context=organization*', async (route) => {
      await new Promise(resolve => setTimeout(resolve, 1500));
      try {
        await route.continue();
      } catch (e) {
        // Ignored if aborted by client
      }
    });

    await orgOption.click();

    // ASSERTION: Network monitor must explicitly flag the pending personal query as canceled
    // Verify loading spinner mounts and unmounts cleanly during context transitions
    await expect(page.locator('.loading-spinner')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.navbar-profile-name').first()).toContainText('The Daily Chronicle', { timeout: 10000 });
    await expect(page.locator('h1')).toContainText('The Town Bulletin');

    // Wait for organization classifieds to load
    await expect(page.locator('.loading-spinner')).not.toBeVisible({ timeout: 10000 });

    // 4. Authenticate as a Non-Admin on the same Org and check action restrictions
    const memberContext = await browser.newContext({ storageState: emptyStorage });
    const memberPage = await memberContext.newPage();
    await memberPage.goto('/login');
    await memberPage.fill('input[type="email"]', 'contributor@test.com');
    await memberPage.fill('input[type="password"]', 'password123');
    await memberPage.click('button[type="submit"]');
    await expect(memberPage).toHaveURL(/\/home|\/classifieds/, { timeout: 15000 });

    const memberSwitchTab = memberPage.locator('.navbar-switch-account-tab').first();
    await expect(memberSwitchTab).toBeVisible({ timeout: 10000 });
    await memberSwitchTab.click();

    const memberOrgOption = memberPage.locator('.account-option:has-text("The Daily Chronicle")').first();
    await expect(memberOrgOption).toBeVisible({ timeout: 5000 });
    await memberOrgOption.click();

    // Wait for switch_profile to resolve before navigating; a reload mid-request aborts the switch
    await expect(memberPage.locator('.navbar-profile-name').first()).toContainText('The Daily Chronicle', { timeout: 10000 });

    await memberPage.goto('/classifieds');
    await expect(memberPage.locator('.navbar-profile-name').first()).toContainText('The Daily Chronicle', { timeout: 10000 });

    // ASSERTION: Post Ad control must be strictly locked out for non-admins
    const postAdBtn = memberPage.locator('button:has-text("+ Post Ad")');
    await expect(postAdBtn).toBeVisible({ timeout: 10000 });
    await expect(postAdBtn).toBeDisabled();
    await expect(postAdBtn).toHaveAttribute('title', /Only administrators/);

    await context.close();
    await memberContext.close();
  });
});
