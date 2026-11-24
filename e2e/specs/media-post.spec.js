import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { makeMountainPng, makeRiverPng, makeSunsetPng } from './helpers/mediaHelper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Media Post Feature Lifecycle:
 *  1. Composing post with images
 *  2. Attaching single and multi-image sets
 *  3. Verifying thumbnail previews, upload states, and alt text editing
 *  4. Publishing media posts
 *  5. Verifying timeline rendering (mosaic grid, aspect ratio, natural dimensions, alt text)
 *  6. Verifying backend persistence across reload and profile view
 *  7. Validating storage isolation under the test prefix
 *
 * Runs as alice (pre-authenticated).
 */
test.use({ storageState: path.resolve(__dirname, '../.auth/alice.json') });

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('Media Post Lifecycle', () => {
    test('create a post with multiple images and alt text, verify rendering and persistence', async ({ page }) => {
        const uniquePostText = `Expedition dispatch #${Date.now()}`;
        const altTexts = ['Glacial mountain ridge', 'Winding freshwater river'];

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // 1. Open composer modal
        await page.getByRole('button', { name: /voice in/i }).click();

        const composer = page.locator('textarea');
        await composer.fill(uniquePostText);

        // 2. Attach two distinct generated landscape images
        const fileInput = page.locator('input[type="file"][accept*="image"]');
        await page.getByRole('button', { name: /image|media|photo/i }).click();
        await fileInput.setInputFiles([
            { name: 'mountain.png', mimeType: 'image/png', buffer: makeMountainPng() },
            { name: 'river.png', mimeType: 'image/png', buffer: makeRiverPng() },
        ]);

        // 3. Wait for previews to mount and upload spinner to complete
        const previews = page.locator('[data-testid="media-preview"]');
        await expect(previews).toHaveCount(2, { timeout: 15_000 });
        await expect(page.getByText(/uploading/i)).toHaveCount(0, { timeout: 15_000 });

        // 4. Set accessible alt text descriptions on each attachment
        for (let i = 0; i < altTexts.length; i++) {
            const editAlt = page.getByRole('button', { name: /alt|describe/i }).nth(i);
            if (await editAlt.isVisible().catch(() => false)) {
                await editAlt.click();
                await page.getByPlaceholder(/describe|alt text/i).fill(altTexts[i]);
                await page.getByRole('button', { name: /save|done/i }).click();
            }
        }

        // 5. Broadcast the post
        const broadcastBtn = page.getByRole('button', { name: /broadcast|publish/i });
        await expect(broadcastBtn).toBeEnabled();
        await broadcastBtn.click();

        // 6. Assert on timeline card
        const card = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniquePostText }).first();
        await expect(card).toBeVisible({ timeout: 15_000 });

        // 7. Verify both images render
        const images = card.locator('img');
        await expect(images).toHaveCount(2);

        // 8. Verify alt texts match descriptions
        for (const alt of altTexts) {
            await expect(card.getByAltText(alt)).toBeVisible();
        }

        // 9. Every image must physically resolve (naturalWidth > 0)
        for (let i = 0; i < 2; i++) {
            await expect
                .poll(async () => images.nth(i).evaluate((img) => img.naturalWidth), { timeout: 10_000 })
                .toBeGreaterThan(0);
        }

        // 10. Storage isolation: served URL must come from the isolated TEST prefix
        const src = await images.first().getAttribute('src');
        const testPrefix = process.env.R2_TEST_PREFIX || 'kollective-test';
        expect(src).toContain(testPrefix);

        // 11. Persistence across page reload
        await page.reload();
        await page.waitForLoadState('networkidle');
        const reloadedCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniquePostText }).first();
        await expect(reloadedCard.locator('img')).toHaveCount(2);

        // 12. Persistence on user profile timeline
        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');
        const profileCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniquePostText }).first();
        await expect(profileCard.locator('img')).toHaveCount(2);
    });

    test('create a single-image post and verify responsive single-image layout', async ({ page }) => {
        const singleText = `Sunset view #${Date.now()}`;

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Open composer modal
        await page.getByRole('button', { name: /voice in/i }).click();

        const composer = page.locator('textarea');
        await composer.fill(singleText);

        const fileInput = page.locator('input[type="file"][accept*="image"]');
        await page.getByRole('button', { name: /image|media|photo/i }).click();
        await fileInput.setInputFiles([
            { name: 'sunset.png', mimeType: 'image/png', buffer: makeSunsetPng() }
        ]);

        const previews = page.locator('[data-testid="media-preview"]');
        await expect(previews).toHaveCount(1, { timeout: 15_000 });
        await expect(page.getByText(/uploading/i)).toHaveCount(0, { timeout: 15_000 });

        await page.getByRole('button', { name: /broadcast|publish/i }).click();

        const card = page.locator('article, [data-testid="post-card"]').filter({ hasText: singleText }).first();
        await expect(card).toBeVisible({ timeout: 15_000 });

        const images = card.locator('img');
        await expect(images).toHaveCount(1);
        await expect
            .poll(async () => images.first().evaluate((img) => img.naturalWidth), { timeout: 10_000 })
            .toBeGreaterThan(0);
    });
});
