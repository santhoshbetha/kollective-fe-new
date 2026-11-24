import { test, expect } from '@playwright/test';

test.describe('Rich OpenGraph Async Link Preview Card Automation Suite', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('verifies that posts with external URLs parse metadata asynchronously and render preview cards after backend task completion', async ({ page }) => {
    // Intercept login for test editor user session baseline
    await page.route('**/api/users/login*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'mock-editor-token',
          user: {
            id: 'user-1',
            name: 'Editor',
            username: 'editor',
            handle: '@editor',
            email: 'editor@newspaper.com',
          },
        }),
      });
    });

    // 1. Authenticate standard test user session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');

    // 2. STAGE 1: Initial load returns the post WITHOUT the preview data (Task.start is still running)
    let isReloaded = false;
    await page.route('**/api/v1/timeline*', async (route) => {
      if (!isReloaded) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            posts: [{
              id: "async-link-post-404",
              text: "Check out this independent report: https://theguardian.com",
              author: { id: "user-1", name: "Editor", handle: "@editor" },
              link_preview: null // Background worker has not finished crawling yet
            }]
          })
        });
      } else {
        // STAGE 2: Subsequent polling/refresh requests return the fully populated object metadata
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            posts: [{
              id: "async-link-post-404",
              text: "Check out this independent report: https://theguardian.com",
              author: { id: "user-1", name: "Editor", handle: "@editor" },
              link_preview: {
                title: "The Guardian Independent News",
                description: "Breaking global news, investigative journalism, and analysis.",
                image_url: "https://guim.co.uk",
                url: "https://theguardian.com"
              }
            }]
          })
        });
      }
    });

    // 3. Move to home timeline feed view
    await page.goto('/home');

    // Verify the post text renders, but the preview link box is absent on step 1
    await expect(page.locator('#post-async-link-post-404')).toBeVisible();
    await expect(page.locator('#post-async-link-post-404').locator('a[href*="theguardian.com"]')).not.toBeVisible();

    // 4. TRIGGER REFALC CONCURRENCY UPDATE: Trigger a timeline pull-to-refresh or window navigation reload
    // to pick up the changes committed by the asynchronous Elixir Task block
    isReloaded = true;
    await page.reload();

    // Locate the resulting link preview container box now populated on reload
    const previewCard = page.locator('#post-async-link-post-404').locator('a[href*="theguardian.com"]');
    await expect(previewCard).toBeVisible();

    // 5. METADATA STRUCTURAL ASSERTIONS
    await expect(previewCard.locator('h4, .preview-title').filter({ hasText: 'The Guardian Independent News' })).toBeVisible();
    await expect(previewCard.locator('.preview-desc').filter({ hasText: 'Breaking global news' })).toBeVisible();
    
    const previewImg = previewCard.locator('img');
    await expect(previewImg).toBeVisible();
    await expect(previewImg).toHaveAttribute('src', 'https://guim.co.uk');

    // Verify the card acts as a safe outward proxy link pointing to an isolated tab
    await expect(previewCard).toHaveAttribute('target', '_blank');
    await expect(previewCard).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
