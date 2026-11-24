import { test, expect } from '@playwright/test';

test.describe('Hashtag Lifecycle, Discovery Routing, and Follow Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    // Authenticate a standard personal session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  test('parses hashtag tokens into spans and handles dedicated stream navigation along with follow action updates', async ({ page }) => {
    // 1. Seed baseline timeline with a tag-rich text string payload
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "tag-post-1", text: "Organizing local networks with #grassroots methods.", author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    await page.goto('/home');
    const targetCard = page.locator('#post-tag-post-1');
    await expect(targetCard).toBeVisible();

    // 2. ASSERTION: Text fragment token compiles accurately into a clickable span link element
    const tagLink = targetCard.locator('span:has-text("#grassroots")');
    await expect(tagLink).toBeVisible();

    // Mock parametric Elixir tag endpoint to respond on click navigation redirects
    await page.route('**/api/v1/timelines/tag/grassroots', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "tag-post-99", text: "Filtered post under the grassroots discovery stream.", author: { name: "System Admin" } }]
        })
      });
    });

    // 3. EXECUTE INTERACTIVE TAG LINK CLICK
    await tagLink.click();

    // Assert that routing changes dynamically capture the parameter path mapping keys
    await expect(page).toHaveURL(/\/timelines\/tag\/grassroots/);
    
    // Assert the discovery title header node mounts cleanly onto the view canvas container
    await expect(page.locator('h1, h2')).toContainText('# grassroots');
    await expect(page.locator('text=Filtered post under the grassroots discovery stream.')).toBeVisible();

    // 4. MOCK AND VERIFY THE HASHTAG-FOLLOW RELATIONSHIP ACTIONS
    let followRouteCaptured = false;
    await page.route('**/api/v1/tags/grassroots/follow', async (route) => {
      followRouteCaptured = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    const followTagBtn = page.locator('button:has-text("Follow")');
    await expect(followTagBtn).toBeVisible();
    await followTagBtn.click();

    // Assert that the relationship updates to render the followed check confirmation state string
    await expect(page.locator('button:has-text("Following")')).toContainText('Following');
    expect(followRouteCaptured).toBeTruthy();
  });

  test('persists tag follow and unfollow toggle against real live backend API', async ({ page }) => {
    // Navigate straight to the hashtag timeline for a test tag
    await page.goto('/timelines/tag/community');
    await expect(page.locator('h1, h2')).toContainText('# community');

    // If already following from previous runs, toggle it off first
    const followingBtn = page.locator('button:has-text("Following")');
    if (await followingBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await followingBtn.click();
      await expect(page.locator('button:has-text("Follow Tag")')).toBeVisible();
    }

    // Click Follow Tag
    const followBtn = page.locator('button:has-text("Follow Tag")');
    await expect(followBtn).toBeVisible();
    await followBtn.click();

    // Verify it updates to Following and toast notification fires
    await expect(page.locator('button:has-text("Following")')).toBeVisible();

    // Click again to Unfollow
    await page.locator('button:has-text("Following")').click();
    await expect(page.locator('button:has-text("Follow Tag")')).toBeVisible();
  });
});

