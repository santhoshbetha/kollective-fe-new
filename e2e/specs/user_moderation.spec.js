import { test, expect } from '@playwright/test';

test.describe('User Moderation Core Lifecycle: Mute and Block Boundaries', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.project.name !== 'alice') {
      test.skip();
    }
  });

  // =========================================================================
  // MATRIX 1: MUTE LIFECYCLE & INSTANT TIMELINE EVICTION
  // =========================================================================
  test('mutes an author from the post menu and immediately evicts the card from the DOM', async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();

    // 1. Authenticate Alice
    await page.goto('/login');
    await page.fill('input[type="email"]', 'alice@kollective-test.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/home', { timeout: 15000 });

    // 2. Mock timeline containing a post from Mallory
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [
            {
              id: 'mallory-post-666',
              text: 'Offensive post text that Alice wants to mute.',
              author: { id: 'mallory-99', name: 'Mallory', handle: '@mallory' }
            }
          ]
        })
      });
    });

    await page.goto('/home');
    const postCard = page.locator('#post-mallory-post-666, article:has-text("Mallory")');
    await expect(postCard).toBeVisible();

    // 3. Intercept the Mute API POST request
    await page.route('**/api/v1/accounts/mallory-99/mute', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    // 4. Open the More Actions menu and click Mute
    await postCard.locator('button[title="More actions"]').click();
    const muteBtn = page.locator('button:has-text("Mute @mallory")');
    await expect(muteBtn).toBeVisible();
    await muteBtn.click();

    // 5. ASSERT: Post is immediately evicted from the timeline DOM and toast appears
    await expect(postCard).not.toBeVisible();
    await expect(page.locator('text=You have muted @mallory.')).toBeVisible();

    await context.close();
  });

  // =========================================================================
  // MATRIX 2: MULTI-USER BLOCK & PROFILE ACCESS DENIAL
  // =========================================================================
  test('enforces strict access denial when a blocked user attempts to view the blocker profile', async ({ browser }) => {
    // Context B: Bob (The Blocked User)
    const bobContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const bobPage = await bobContext.newPage();

    // 1. Authenticate Bob
    await bobPage.goto('/login');
    await bobPage.fill('input[type="email"]', 'bob@kollective-test.com');
    await bobPage.fill('input[type="password"]', 'password123');
    await bobPage.click('button[type="submit"]');
    await bobPage.waitForURL('**/home', { timeout: 15000 });

    // 2. Mock backend response simulating that Alice (alice-id-111) has blocked Bob
    await bobPage.route('**/api/v1/accounts/alice-id-111', async (route) => {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'blocked',
          message: 'You are blocked from viewing this resource.'
        })
      });
    });

    // 3. Bob attempts to navigate directly to Alice's profile page
    await bobPage.goto('/profile/alice-id-111');

    // 4. ASSERT: Bob sees the locked Block Banner and cannot see Alice's bio or posts
    const blockScreen = bobPage.locator('.blocked-profile-banner').first();
    await expect(blockScreen).toBeVisible();
    await expect(blockScreen).toContainText('You are blocked from following or viewing this account');

    // Ensure profile posts and bio are completely absent from the DOM
    await expect(bobPage.locator('.profile-bio-container')).not.toBeVisible();
    await expect(bobPage.locator('.timeline')).not.toBeVisible();

    await bobContext.close();
  });
});

