import { test, expect } from '@playwright/test';

test.describe('Hashtag Discovery Search and Subscriptions Panel Lifecycle', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    // Authenticate a standard personal session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  // =========================================================================
  // TEST 1: DISCOVERY SEARCH BOX ROUTING & PARAMETER DELIVERY
  // =========================================================================
  test('verifies searching a tag token routes directly to the frontend-compliant query string endpoint', async ({ page }) => {
    let capturedSearchUrl = null;

    // Intercept discovery endpoint query to track search query parameters
    await page.route('**/api/v1/discovery/hashtag*', async (route) => {
      capturedSearchUrl = route.request().url();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: "success",
          tag: "grassroots",
          data: [{ id: "tag-post-1", text: "Rich discovery tag query results", author: { name: "Organizer" } }]
        })
      });
    });

    const searchInput = page.locator('.search-box-input, input[placeholder*="Search"]');
    await expect(searchInput).toBeVisible();

    // Type query with a hash prefix symbol
    await searchInput.fill('#grassroots');
    await searchInput.press('Enter');

    // Assert that the page redirected to /timeline?search_type=tag&tag=grassroots
    await expect(page).toHaveURL(/\/timeline\?.*search_type=tag.*tag=grassroots/);

    // Wait for the discovery feed content to load before validating captured URL
    await expect(page.locator('text=Rich discovery tag query results')).toBeVisible();

    // Verify the query sanitized the '#' marker cleanly
    expect(capturedSearchUrl).toContain('tag=grassroots');
  });

  // =========================================================================
  // TEST 2: FOLLOWED HASHTAG BADGE LIST ELEMENT INITIALIZATION IN PROFILE
  // =========================================================================
  test('asserts Followed Hashtags section hydates string lists from the API and lists clickable items', async ({ page }) => {
    // Mock followed_tags lookup route to return a list of sub-strings
    await page.route('**/api/v1/followed_tags', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ followed_tags: ["grassroots", "mutualaid", "tenantspower"] })
      });
    });

    await page.goto('/profile');
    const tagsTab = page.locator('button:has-text("Followed Tags"), [role="tab"]:has-text("Followed Tags")');
    await expect(tagsTab).toBeVisible();
    await tagsTab.click();
    
    // Locate the followed tags wrapper container element module
    const tagsContainer = page.locator('.followed-tags-list');
    await expect(tagsContainer).toBeVisible();

    // ASSERTION: Verify the list items render as clickable elements prefixed with a hash marker
    const tagBadgeItem = tagsContainer.locator('text=# grassroots');
    await expect(tagBadgeItem).toBeVisible();

    // Mock parametric timeline endpoint destination to catch navigation triggers
    await page.route('**/api/v1/timelines/tag/grassroots', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ posts: [{ id: "tag-post-1", text: "Parametric stream item" }] })
      });
    });

    // Click the badge and assert it loads the direct parameter timeline container route page
    await tagBadgeItem.click();
    await expect(page).toHaveURL(/\/timelines\/tag\/grassroots/);
  });
});
