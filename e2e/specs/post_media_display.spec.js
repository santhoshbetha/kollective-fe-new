import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');

// 1x1 transparent PNG so the <img> actually resolves while we assert styles.
const PNG_1x1 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/**
 * Focal Point Post Media Display Integration Matrix
 *
 * Verifies that `PostCard` / `PostMedia` / `PostMediaGrid` render image cells
 * with the Mastodon-style focal point translated into CSS object-position:
 *   percentageX = ((focal_x + 1) / 2) * 100
 *   percentageY = (1 - (focal_y + 1) / 2) * 100
 *
 * Runs once as alice (pre-authenticated storage state).
 */
test.describe('Focal Point Post Media Display Integration Matrix', () => {
    test.beforeEach(async ({}, testInfo) => {
        if (testInfo.project.name !== 'alice') {
            test.skip();
        }
    });

    test('renders structured focal-point media with accurate object-position', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Mock the home timeline with a structured media attachment carrying
        // focal_x = 0.5 and focal_y = -0.5.
        await page.route('**/api/v1/timeline*', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    posts: [
                        {
                            id: 'focal-post-1',
                            text: 'Testing structured focal point display!',
                            media_attachments: [
                                { id: 'm-1', url: PNG_1x1, focal_x: 0.5, focal_y: -0.5 },
                            ],
                            author: { id: 'user-1', name: 'Editor' },
                        },
                    ],
                }),
            });
        });

        await page.goto('/home');

        const postImage = page.locator('#post-focal-post-1 img[style*="object-position"]');
        await expect(postImage).toBeVisible({ timeout: 15_000 });

        // focal_x 0.5  -> ((0.5 + 1) / 2) * 100 = 75%
        // focal_y -0.5 -> (1 - (-0.5 + 1) / 2) * 100 = 75%
        await expect(postImage).toHaveAttribute('style', /object-position:\s*75%\s*75%/);

        await context.close();
    });

    test('normalizes legacy string image arrays to centered focal coordinates', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Mock the home timeline with a loose string array (legacy shape).
        await page.route('**/api/v1/timeline*', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    posts: [
                        {
                            id: 'legacy-string-post-1',
                            text: 'Testing legacy string image normalization!',
                            images: [PNG_1x1],
                            author: { id: 'user-1', name: 'Editor' },
                        },
                    ],
                }),
            });
        });

        await page.goto('/home');

        const postImage = page.locator('#post-legacy-string-post-1 img[style*="object-position"]');
        await expect(postImage).toBeVisible({ timeout: 15_000 });

        // No focal coordinates -> default centered at 50% 50%.
        await expect(postImage).toHaveAttribute('style', /object-position:\s*50%\s*50%/);

        await context.close();
    });
});
