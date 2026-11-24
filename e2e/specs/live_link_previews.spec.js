import { test, expect } from '@playwright/test';

test.describe('Real-Time Composer Link Card Scraper and Dismissal Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('verifies keystroke url regex detection, debounced skeleton loader states, and preview deletions', async ({ page }) => {
    // 1. Authenticate user session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');

    // 2. Open creator composer panel
    await page.goto('/home');
    await page.click('button:has-text("Broadcast")');

    const composerTextarea = page.locator('.post-composer-input, textarea');
    await expect(composerTextarea).toBeVisible();

    // Set up mock route interceptor tracking the live scraper endpoint parameters
    let apiCallIntercepted = false;
    await page.route('**/api/v1/preview_cards/fetch', async (route) => {
      apiCallIntercepted = true;
      // Introduce an intentional delay to let Playwright visually capture the skeleton state
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          preview_card: {
            id: "card-99",
            title: "Example Workspace Domain",
            description: "An isolated domain used strictly for automated test suites.",
            image_url: "https://example.com",
            domain: "example.com"
          }
        })
      });
    });

    // 3. STEP 1: Type a string containing a valid web link into the editor
    await composerTextarea.fill('Review this reference blueprint link: https://example.com');

    // ASSERTION: Verify the layout loader skeleton mounts instantly before debounce finishes
    const loadingSkeleton = page.locator('.loading-skeleton');
    await expect(loadingSkeleton).toBeVisible();

    // 4. STEP 2: Wait for network fulfillment and check the rendered summary card element layout
    const richLinkCard = page.locator('a:has-text("Example Workspace Domain")');
    await expect(richLinkCard).toBeVisible();
    await expect(richLinkCard.locator('h4, .preview-title')).toContainText('Example Workspace Domain');
    
    // Verify the background network call successfully logged
    expect(apiCallIntercepted).toBeTruthy();

    // 5. STEP 3: Test user control dismissal boundaries via the 'X' trigger icon click
    const removeBtn = page.locator('button:has-text("✕"), button[title*="Remove"]');
    await removeBtn.click();

    // ASSERTIONS: Summary card must unmount immediately, text content must stay unchanged
    await expect(richLinkCard).not.toBeVisible();
    await expect(composerTextarea).toHaveValue('Review this reference blueprint link: https://example.com');
  });
});
