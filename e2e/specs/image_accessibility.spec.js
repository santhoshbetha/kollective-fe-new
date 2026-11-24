import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Image Alternative Text Entry & Rendering Matrix Accessibility Suite.
 *
 * Covers two surfaces:
 *  1. Entry: the ALT dialog in the composer must package the description into
 *     the outbound media_attachments payload (description field).
 *  2. Display: the timeline grid must render the custom string as the native
 *     <img alt> (screen readers) and mount a visible "ALT" badge overlay for
 *     sighted users.
 *
 * Runs as alice (pre-authenticated storage state).
 */
test.use({ storageState: path.resolve(__dirname, '../.auth/alice.json') });

test.beforeEach(async ({}, testInfo) => {
    // Only the alice project runs this spec (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('Image Alternative Text Entry and Rendering Matrix Accessibility Suite', () => {
    test('maps alt text into the payload and renders custom alt + ALT badge on the feed', async ({ page }) => {
        const altText = 'A close-up photograph of a municipal tenant organizing flyer pinned to a bulletin board.';

        // ── 1. Open the composer ─────────────────────────────────────────────
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await page.getByRole('button', { name: /voice in/i }).click();

        const composer = page.locator('textarea');
        await composer.fill('Accessible media post');

        // ── 2. Attach the mock image fixture ─────────────────────────────────
        const fileInput = page.locator('input[type="file"][accept*="image"]');
        await fileInput.setInputFiles(path.resolve(__dirname, '../fixtures/avatar-mock.png'));

        const previews = page.locator('[data-testid="media-preview"]');
        await expect(previews).toHaveCount(1, { timeout: 15_000 });
        await expect(page.getByText(/uploading/i)).toHaveCount(0, { timeout: 15_000 });

        // ── 3. Launch the dedicated ALT dialog and enter a description ───────
        const altTriggerBtn = page.getByRole('button', { name: /alt|describe/i });
        await expect(altTriggerBtn).toBeVisible();
        await altTriggerBtn.click();

        const altInputField = page.getByPlaceholder(/describe|alt text/i);
        await expect(altInputField).toBeVisible();
        await altInputField.fill(altText);
        await page.getByRole('button', { name: /save|done/i }).click();

        // ── 4. Intercept the outbound POST to capture the payload ────────────
        let transmittedDataPayload = null;
        await page.route('**/api/v1/posts', async (route) => {
            if (route.request().method() === 'POST') {
                transmittedDataPayload = route.request().postDataJSON();
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    headers: { 'Access-Control-Allow-Origin': '*' },
                    body: JSON.stringify({ data: { id: 'accessible-post-77', text: 'Accessible media post' } })
                });
            } else {
                await route.continue();
            }
        });

        await page.getByRole('button', { name: /broadcast|publish/i }).click();
        await expect.poll(() => transmittedDataPayload, { timeout: 15_000 }).not.toBeNull();

        // The composer wraps the body as { post: {...} }.
        const postPayload = transmittedDataPayload?.post || transmittedDataPayload || {};
        const targetedAttachments = postPayload.media_attachments || postPayload.images;
        expect(targetedAttachments).toBeDefined();

        const describedAttachment = targetedAttachments.find(
            (a) => typeof a === 'object' && (a.description || a.alt)
        );
        expect(describedAttachment).toBeTruthy();
        expect(describedAttachment.description || describedAttachment.alt).toBe(altText);

        // ── 5. Mock the timeline and verify the display matrix ───────────────
        await page.route('**/api/v1/timeline*', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                headers: { 'Access-Control-Allow-Origin': '*' },
                body: JSON.stringify({
                    data: [
                        {
                            id: 'accessible-post-77',
                            text: 'Check out our latest publication!',
                            content: 'Check out our latest publication!',
                            category: 'post',
                            media_attachments: [
                                {
                                    id: 'm-77',
                                    url: '/fixtures/avatar-mock.png',
                                    description: 'A close-up photograph of an organizing flyer.'
                                }
                            ],
                            author: { id: 'user-1', name: 'Editor', username: 'editor', handle: '@editor' },
                            likes_count: 0,
                            reblogs_count: 0,
                            replies_count: 0
                        }
                    ]
                })
            });
        });

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Native <img alt> carries the exact custom description for screen readers.
        const renderedImage = page.locator('#post-accessible-post-77 img').first();
        await expect(renderedImage).toBeVisible({ timeout: 15_000 });
        await expect(renderedImage).toHaveAttribute('alt', 'A close-up photograph of an organizing flyer.');

        // Visible "ALT" token badge overlays the image container for sighted users.
        const altVisualBadge = page.locator('#post-accessible-post-77').getByText('ALT', { exact: true });
        await expect(altVisualBadge).toBeVisible();
    });
});
