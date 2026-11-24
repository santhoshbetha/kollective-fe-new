import { test, expect } from '@playwright/test';

test.describe('Content Warning (CW) Concealment and Visibility Lifecycle Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('verifies custom content warnings are sent on creation and successfully conceal timeline body media until clicked', async ({ page }) => {
    // 1. Authenticate standard test user session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');

    // 2. Open creator composer panel
    await page.goto('/home');
    await page.click('button:has-text("Broadcast")');

    // Trigger Content Warning input field activation toggle click
    const cwToggleBtn = page.locator('button[title*="Content Warning"], button:has-text("CW")');
    await expect(cwToggleBtn).toBeVisible();
    await cwToggleBtn.click();

    // Fill out the warning description reason flag
    const cwInputField = page.locator('[placeholder*="Content Warning description"]');
    await expect(cwInputField).toBeVisible();
    await cwInputField.fill('Spoilers for movie ending');

    // Type the actual underlying hidden post body text
    const composerTextarea = page.locator('.post-composer-input, textarea');
    await composerTextarea.fill('The main character was dreaming the entire time!');

    // Mock API response to intercept and verify parameter delivery
    let interceptedCreationPayload = null;
    await page.route('**/api/v1/posts', async (route) => {
      interceptedCreationPayload = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    await page.locator('.publish-btn').click();
    await expect.poll(() => interceptedCreationPayload).not.toBeNull();
    
    // Assert the data parameters carry our content warning text mapping strings
    expect(interceptedCreationPayload.content_warning || interceptedCreationPayload.spoiler_text).toEqual('Spoilers for movie ending');

    // 3. SEED TIMELINE FEED WITH AN ACTIVE SENSITIVE POST
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{
            id: "sensitive-post-101",
            text: "The main character was dreaming the entire time!",
            content_warning: "Spoilers for movie ending",
            spoiler_text: "Spoilers for movie ending",
            media_attachments: [{ id: "m-10", url: "/fixtures/avatar-mock.png" }],
            author: { id: "user-1", name: "Editor" }
          }]
        })
      });
    });

    await page.goto('/home');
    const sensitiveCard = page.locator('#post-sensitive-post-101');
    await expect(sensitiveCard).toBeVisible();

    // 4. CRITICAL INITIAL STATE CONCEALMENT ASSERTIONS
    // The warning label must mount, but the hidden secret text must NOT be visible yet
    await expect(sensitiveCard.locator('text=Spoilers for movie ending')).toBeVisible();
    await expect(sensitiveCard.locator('text=The main character was dreaming')).not.toBeVisible();
    await expect(sensitiveCard.locator('img')).not.toBeVisible();

    // 5. INTERACTIVE UNVEIL CLICK TEST
    const showContentBtn = sensitiveCard.locator('button:has-text("Show Content")');
    await expect(showContentBtn).toBeVisible();
    await showContentBtn.click();

    // ASSERTIONS: Hidden text and media attachments must instantly mount or reveal on the DOM layout
    await expect(sensitiveCard.locator('text=The main character was dreaming')).toBeVisible();
    await expect(sensitiveCard.locator('img')).toBeVisible();

    // Verify toggle reverses smoothly
    const hideContentBtn = sensitiveCard.locator('button:has-text("Hide Content")');
    await expect(hideContentBtn).toBeVisible();
    await hideContentBtn.click();
    await expect(sensitiveCard.locator('text=The main character was dreaming')).not.toBeVisible();
  });
});

