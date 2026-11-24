import { test, expect } from '@playwright/test';

test.describe('Hashtag Profile Tab Migration and Real-Time Synchronization Lifecycle', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('verifies that following a hashtag hydates the profile dashboard tab panel instantly without relogging', async ({ page }) => {
    // 1. Authenticate standard test user session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');

    // 2. ASSERTION: Verify the sidebar has been cleanly stripped of the clumsy list module
    await expect(page.locator('#followed-tags-sidebar, .followed-tags-list-container')).not.toBeVisible();

    // 3. SEED INITIAL COLD STORAGE: User currently follows zero hashtags
    let followedTagsPayload = { followed_tags: [] };
    await page.route('**/api/v1/followed_tags', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(followedTagsPayload)
      });
    });

    // 4. NAVIGATE TO A HASHTAG DISCOVERY PAGE AND EXECUTE FOLLOW MUTATION
    await page.route('**/api/v1/timelines/tag/grassroots', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ posts: [] }) });
    });

    await page.goto('/timelines/tag/grassroots');
    const followBtn = page.locator('button:has-text("Follow")');
    await expect(followBtn).toBeVisible();

    // Intercept follow network POST action and dynamically append tag to mock server state
    await page.route('**/api/v1/tags/grassroots/follow', async (route) => {
      followedTagsPayload = { followed_tags: ["grassroots"] }; // Simulate backend change row commit
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    // Click Follow Tag!
    await followBtn.click();
    await expect(page.locator('button:has-text("Following")')).toContainText('Following');

    // 5. MOVE DIRECTLY INTO THE USER PROFILE VIEWPORT CANVAS
    await page.goto('/profile');

    // Select the newly migrated "Followed Tags" horizontal dashboard tab module
    const tagsTab = page.locator('button:has-text("Followed Tags"), [role="tab"]:has-text("Followed Tags")');
    await expect(tagsTab).toBeVisible();
    await tagsTab.click();

    // CRITICAL INSTANT-POPULATION ASSERTION:
    // The list cell wrapper element must display the newly followed item immediately without a fresh relog session
    const interactiveTagBadge = page.locator('.profile-content, .followed-tags-list').locator('text=# grassroots');
    await expect(interactiveTagBadge).toBeVisible();
  });
});
