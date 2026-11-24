import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { makeMountainPng } from './helpers/mediaHelper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.use({ storageState: path.resolve(__dirname, '../.auth/alice.json') });

test.beforeEach(async ({}, testInfo) => {
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('Focal Point Alignment System', () => {
    test('clicking .cursor-crosshair sets focal point coordinates, transmits to POST /api/v1/posts, and applies objectPosition on timeline', async ({ page }) => {
        const uniquePostText = `Focal point alignment dispatch #${Date.now()}`;

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // 1. Open composer modal
        await page.getByRole('button', { name: /voice in/i }).click();

        const composer = page.locator('textarea');
        await composer.fill(uniquePostText);

        // 2. Attach image
        const fileInput = page.locator('input[type="file"][accept*="image"]');
        await page.getByRole('button', { name: /image|media|photo/i }).click();
        await fileInput.setInputFiles([
            { name: 'mountain.png', mimeType: 'image/png', buffer: makeMountainPng() },
        ]);

        // 3. Wait for preview with .cursor-crosshair selector to mount
        const crosshair = page.locator('.cursor-crosshair').first();
        await expect(crosshair).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText(/uploading/i)).toHaveCount(0, { timeout: 15_000 });

        // 4. Click at 75% width, 25% height to target quadrant (focal_x: 0.5, focal_y: 0.5)
        const box = await crosshair.boundingBox();
        expect(box).not.toBeNull();
        await crosshair.click({
            position: {
                x: box.width * 0.75,
                y: box.height * 0.25
            }
        });

        // Verify the coordinate indicator reflects approx 0.50
        await expect(page.getByText(/X:\s*\+?0\.50\s*\|\s*Y:\s*\+?0\.50/i)).toBeVisible();

        // 5. Intercept POST /api/v1/posts and verify transmission of focal_x: 0.5, focal_y: 0.5
        const postPromise = page.waitForRequest(
            (request) =>
                request.url().includes('/api/v1/posts') &&
                request.method() === 'POST' &&
                !request.url().includes('/posts/search')
        );

        const broadcastBtn = page.getByRole('button', { name: /broadcast|publish/i });
        await expect(broadcastBtn).toBeEnabled();
        await broadcastBtn.click();

        const request = await postPromise;
        const rawBody = request.postData();
        const interceptedPayload = rawBody ? JSON.parse(rawBody) : {};

        const capturedFocalX =
            interceptedPayload.focal_x ??
            interceptedPayload.post?.focal_x ??
            interceptedPayload.media_attachments?.[0]?.focal_x;
        const capturedFocalY =
            interceptedPayload.focal_y ??
            interceptedPayload.post?.focal_y ??
            interceptedPayload.media_attachments?.[0]?.focal_y;

        expect(capturedFocalX).toBeCloseTo(0.5, 1);
        expect(capturedFocalY).toBeCloseTo(0.5, 1);

        // 6. Assert on timeline card and objectPosition styling
        const card = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniquePostText }).first();
        await expect(card).toBeVisible({ timeout: 15_000 });

        const postImage = card.locator('img').first();
        await expect(postImage).toBeVisible({ timeout: 10_000 });

        // Verify CSS object-position style equals "75% 25%"
        await expect(postImage).toHaveCSS('object-position', '75% 25%');
    });
});

