import { test, expect } from '@playwright/test';

test.describe('Bookmarks Dashboard Sorting Matrix and Menu Sanitization', () => {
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
  // TEST 1: BOOKMARK SELF-POST DROPDOWN OVERRIDES
  // =========================================================================
  test('verifies self-bookmarked cards sanitize context dropdowns and strip moderation links', async ({ page }) => {
    // Seed database mock to return a bookmarked self-post record
    await page.route('**/api/v1/bookmarks*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          bookmarks: [{ id: "b-self-post-1", text: "My archived note", bookmarked: true, author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    await page.goto('/settings?tab=bookmarks'); // or your active bookmarks dashboard page path
    const targetCard = page.locator('#post-b-self-post-1');
    await expect(targetCard).toBeVisible();

    // Click the 3-dot dropdown panel trigger icon
    await targetCard.locator('button[title="More actions"]').click();

    // ASSERTIONS: Moderation flags must be completely absent from self-cards
    await expect(page.locator('button:has-text("Mute")')).not.toBeVisible();
    await expect(page.locator('button:has-text("Report")')).not.toBeVisible();
    await expect(page.locator('button:has-text("Remove Bookmark")')).toBeVisible();

    // Close the dropdown menu before checking post body
    await page.keyboard.press('Escape');

    // ASSERTION: Action bar is removed on self posts in bookmarks page
    await expect(targetCard.locator('.action-bar-row')).not.toBeVisible();
  });

  // =========================================================================
  // TEST 2: MEDIA VS LINK TAB FILTER SEGREGATION
  // =========================================================================
  test('asserts bookmarks multi-tab panels sort media arrays and links dynamically', async ({ page }) => {
    // Seed separate content types into the mock bookmarks array
    await page.route('**/api/v1/bookmarks*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          bookmarks: [
            { id: "b-text-1", text: "Pure text item node", bookmarked: true, media_attachments: [], link_preview: null, author: { name: "Friend" } },
            { id: "b-img-2", text: "Photo layout", bookmarked: true, media_attachments: [{ url: "/img.png" }], link_preview: null, author: { name: "Friend" } },
            { id: "b-link-3", text: "Check link", bookmarked: true, media_attachments: [], link_preview: { url: "https://og.com", title: "OG Card" }, author: { name: "Friend" } }
          ]
        })
      });
    });

    await page.goto('/settings?tab=bookmarks');

    // 1. CHK MEDIA TAB: Click the Media sorting controller filter
    await page.locator('button:has-text("Media"), [role="tab"]:has-text("Media")').click();
    await expect(page.locator('text=Photo layout')).toBeVisible();
    await expect(page.locator('text=Pure text item node')).not.toBeVisible();

    // 2. CHK LINKS TAB: Click the Links sorting controller filter
    await page.locator('button:has-text("Links"), [role="tab"]:has-text("Links")').click();
    await expect(page.locator('text=Check link')).toBeVisible();
    await expect(page.locator('text=Photo layout')).not.toBeVisible();
  });

  // =========================================================================
  // TEST 3: BOOKMARKS REMOVED FROM SETTINGS SIDEBAR
  // =========================================================================
  test('asserts bookmarks option is removed from settings page sidebar', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('button:has-text("Bookmarks")')).not.toBeVisible();
  });
});

