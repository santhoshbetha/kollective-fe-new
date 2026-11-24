import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.describe('Post Context Menu Surface Scoping Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }, testInfo) => {
    if (testInfo.project.name !== 'alice') test.skip();

    // Authenticate user session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  // =========================================================================
  // SCENARIO 1: THE HOME TIMELINE FEED CHECK (MUST BE HIDDEN)
  // =========================================================================
  test('asserts Edit and Delete options are hidden on self-posts when viewed inside the main Home Timeline Feed', async ({ page }) => {
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "home-self-post-1", text: "Testing visibility rules", author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    await page.goto('/home');
    const cardElement = page.locator('#post-home-self-post-1, article:has-text("Testing visibility rules")');
    await expect(cardElement).toBeVisible();

    // Click the 3-dot dropdown panel menu trigger
    await cardElement.locator('button[title="More actions"]').click();

    // ASSERTION: System must NOT leak edit/delete options onto home streams
    await expect(page.locator('button:has-text("Edit Post")')).not.toBeVisible();
    await expect(page.locator('button:has-text("Delete Post")')).not.toBeVisible();
  });

  // =========================================================================
  // SCENARIO 2: THE PROFILE DIRECTORY PAGE CHECK (MUST BE VISIBLE)
  // =========================================================================
  test('asserts Edit and Delete options render successfully on self-posts when viewed on the Profile page surface', async ({ page }) => {
    await page.route('**/api/v1/accounts/*/statuses*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "profile-self-post-2", text: "My profile grid post", author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    // Navigate to the user profile layout
    await page.goto('/profile');
    const cardElement = page.locator('#post-profile-self-post-2');
    await expect(cardElement).toBeVisible();

    // Open dropdown panel menu context
    await cardElement.locator('button[title="More actions"]').click();

    // ASSERTION: Management tools must expose themselves cleanly on the profile viewport grid surface
    await expect(page.locator('button:has-text("Edit Post")')).toBeVisible();
    await expect(page.locator('button:has-text("Delete Post")')).toBeVisible();
  });

  // =========================================================================
  // SCENARIO 3: EXTENDED RICH POST EDITING (MEDIA, EMOJIS, CW, CHAR COUNTER)
  // =========================================================================
  test('verifies that editing self-posts renders rich media attachments, emojis, and content warning inputs', async ({ page }) => {
    await page.route('**/api/v1/accounts/*/statuses*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "profile-self-post-rich-edit", text: "Original baseline post row", author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    await page.goto('/profile');
    const cardElement = page.locator('#post-profile-self-post-rich-edit');
    await expect(cardElement).toBeVisible();

    // Open dropdown panel menu context
    await cardElement.locator('button[title="More actions"]').click();
    await page.locator('button:has-text("Edit Post")').click();

    // Verify Content Warning input toggle works
    const cwButton = cardElement.locator('button[title="Toggle Content Warning"]');
    await expect(cwButton).toBeVisible();
    await expect(cwButton).toContainText('CW');
    await cwButton.click();
    const cwInput = cardElement.locator('input[placeholder*="Content Warning description"]');
    await expect(cwInput).toBeVisible();

    // Verify Attach Media button is visible
    await expect(cardElement.locator('button[title="Attach Media"]')).toBeVisible();

    // Verify Character count countdown indicator
    // "Original baseline post row" is 26 characters. 500 - 26 = 474
    await expect(cardElement.locator('text=474')).toBeVisible();

    // Verify Save Changes button is visible
    await expect(cardElement.locator('button:has-text("Save Changes")')).toBeVisible();
  });

  // =========================================================================
  // SCENARIO 4: IMAGE MUTATION PROCESSING ON EDITS
  // =========================================================================
  test('verifies that custom attached images are successfully compiled into the edit post payload', async ({ page }) => {
    // Seed profile timeline with an editable post
    await page.route('**/api/v1/accounts/*/statuses*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "edit-img-post-44", text: "Text to accompany image changes", author: { id: "user-1", name: "Editor" } }]
        })
      });
    });

    // 2. Go to the profile page context where editing is active
    await page.goto('/profile');
    const targetCard = page.locator('#post-edit-img-post-44');
    await expect(targetCard).toBeVisible();

    // Trigger edit view activation panel
    await targetCard.locator('button[title="More actions"]').click();
    await page.locator('button:has-text("Edit Post")').click();

    // 3. TARGET HIDDEN FILE INPUT INSIDE EDIT FORM CANVASES
    const editFileInput = targetCard.locator('input[type="file"]');
    await editFileInput.setInputFiles(path.join(__dirname, '../fixtures/avatar-mock.png'));

    // Intercept outbound network traffic to check payload structures
    let interceptedEditPayload = null;
    await page.route('**/api/v1/posts/edit-img-post-44', async (route) => {
      if (route.request().method() === 'PUT') {
        interceptedEditPayload = route.request().postDataJSON();
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    // 4. SUBMIT FORM ALTERATIONS (Wait for file upload to finalize so button is enabled)
    const saveButton = targetCard.locator('button:has-text("Save Changes")');
    await expect(saveButton).toBeEnabled();
    await saveButton.click();

    // 5. CRITICAL ASSET ARRAY VALUE ASSERTIONS
    await expect.poll(() => interceptedEditPayload).not.toBeNull();
    expect(interceptedEditPayload.images).toBeDefined();
    expect(Array.isArray(interceptedEditPayload.images)).toBeTruthy();
    expect(interceptedEditPayload.images.length).toBeGreaterThan(0);
  });
});
