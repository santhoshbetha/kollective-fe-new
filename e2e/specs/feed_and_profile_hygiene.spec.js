import { test, expect } from '@playwright/test';

test.describe('Timeline Hygiene and Profile Tab Segmentation Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    // Authenticate a standard test session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  // =========================================================================
  // TEST 1: HOME FEED SELF-POST SUPPRESSION
  // =========================================================================
  test('asserts home timeline feed completely filters out self-authored posts', async ({ page }) => {
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [
            { id: "ext-post-1", text: "External follow content", author: { id: "user-99", name: "External Friend" } },
            { id: "self-post-2", text: "My raw personal thought", author: { id: "user-1", name: "Editor" } } // Should be filtered out
          ]
        })
      });
    });

    await page.goto('/home');
    await expect(page.locator('text=External follow content')).toBeVisible();
    await expect(page.locator('text=My raw personal thought')).not.toBeVisible();
  });

  // =========================================================================
  // TEST 2: SELF-POST ACTION BAR LOCKOUT ON PROFILE
  // =========================================================================
  test('verifies that self-posts on the profile page completely hide the interaction toolbar row', async ({ page }) => {
    await page.route('**/api/v1/accounts/*/statuses*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "profile-self-post-88", text: "Welcome to my profile card", author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    await page.goto('/profile');
    const selfCard = page.locator('#post-profile-self-post-88, article:has-text("Welcome to my profile card")');
    await expect(selfCard).toBeVisible();

    // ASSERTION: Interaction action buttons container must be completely absent from the self profile DOM node
    const actionBar = selfCard.locator('.action-bar-row, .like-btn, button:has-text("Like")');
    await expect(actionBar).not.toBeVisible();
  });

  // =========================================================================
  // TEST 3: MEDIA TAB MOSAIC CONVERSION
  // =========================================================================
  test('asserts the profile media tab loads grid cells instead of full text post cards', async ({ page }) => {
    await page.goto('/profile');
    
    // Switch to Media tab view panel
    const mediaTab = page.locator('button:has-text("Media"), [role="tab"]:has-text("Media")');
    await mediaTab.click();

    // ASSERTION: Check that grid elements or thumbnail layouts mount on screen
    // (Adjust selectors based on your specific grid container names)
    await expect(page.locator('.media-grid, [class*="Grid"], .grid')).toBeVisible();
    await expect(page.locator('.post-composer-input')).not.toBeVisible(); // Full post body fields must be gone
  });
});

