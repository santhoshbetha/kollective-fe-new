import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.describe('Video Publishing and Media Mixing Constraints Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    // Authenticate clean user session
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  test('strictly enforces exclusionary rule blocking video attachment when images are staged', async ({ page }) => {
    // 1. Open creator composer modal
    const composerTrigger = page.locator('button:has-text("Voice In"), button:has-text("Broadcast")').first();
    await composerTrigger.click();

    const fileInput = page.locator('input[type="file"]#modal-img-upload, input[type="file"]');
    const avatarPath = path.resolve(__dirname, '../fixtures/avatar-mock.png');
    const videoPath = path.resolve(__dirname, '../fixtures/video-mock.mp4');

    // 2. Stage image first
    await fileInput.setInputFiles(avatarPath);

    // 3. Verify preview grid is mounted
    const previewGrid = page.locator('.media-preview-grid, .grid');
    await expect(previewGrid.first()).toBeVisible({ timeout: 10_000 });

    // 4. Attempt to stage video while image is already staged
    await fileInput.setInputFiles(videoPath);

    // 5. Verify exclusionary error toast
    const mixingToast = page.locator('text=Cannot mix images and video in a single post');
    await expect(mixingToast).toBeVisible({ timeout: 5_000 });

    // 6. Verify image grid remains visible and uploading state is never entered
    await expect(previewGrid.first()).toBeVisible();
    await expect(page.locator('text=Uploading...')).not.toBeVisible();
  });

  test('hides or disables attach media button once a video is staged', async ({ page }) => {
    // 1. Open creator composer modal
    const composerTrigger = page.locator('button:has-text("Voice In"), button:has-text("Broadcast")').first();
    await composerTrigger.click();

    const fileInput = page.locator('input[type="file"]#modal-img-upload, input[type="file"]');
    const videoPath = path.resolve(__dirname, '../fixtures/video-mock.mp4');

    // 2. Stage video directly
    await fileInput.setInputFiles(videoPath);

    // 3. Verify attach media button is hidden or disabled when video is staged
    const attachButton = page.locator('button[title="Attach Media"]');
    await expect(attachButton).not.toBeVisible();
  });
});

