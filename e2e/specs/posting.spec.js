import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Comprehensive Posting Lifecycle Spec:
 *  1. Composing text (character limits, hashtag parsing, draft input)
 *  2. Publishing posts
 *  3. Verifying timeline rendering (author, handle, content, tags)
 *  4. Verifying backend persistence across reload and user profile view
 *
 * Pre-authenticated as alice.
 */
test.use({ storageState: path.resolve(__dirname, '../.auth/alice.json') });

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('Posting Lifecycle', () => {
    test('validation: submit button is disabled when composer is empty', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Open composer modal
        await page.getByRole('button', { name: /voice in/i }).click();

        const submitBtn = page.getByRole('button', { name: /broadcast/i });
        await expect(submitBtn).toBeDisabled();

        // Close composer
        const closeBtn = page.getByRole('button', { name: /close|cancel|✕/i });
        if (await closeBtn.isVisible().catch(() => false)) {
            await closeBtn.click();
        } else {
            await page.keyboard.press('Escape');
        }
    });

    test('composes text, tracks character count, publishes post, and renders on timeline', async ({ page }) => {
        const uniqueText = `Decentralized dispatch #${Date.now()}`;
        const hashtag = '#GridUpdate';
        const fullContent = `${uniqueText} ${hashtag}`;

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // 1. Open composer modal via 'Voice In' button
        await page.getByRole('button', { name: /voice in/i }).click();

        const textarea = page.locator('textarea');
        await expect(textarea).toBeVisible();

        // 2. Type text and verify character counter reflects input length
        await textarea.fill(fullContent);
        const charsLeft = 500 - fullContent.length;
        await expect(page.getByText(String(charsLeft), { exact: true })).toBeVisible();

        // 3. Broadcast post
        const submitBtn = page.getByRole('button', { name: /broadcast/i });
        await expect(submitBtn).toBeEnabled();
        await submitBtn.click();

        // 4. Verify post appears on the home timeline
        const postCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniqueText }).first();
        await expect(postCard).toBeVisible({ timeout: 15_000 });

        // 5. Verify author attribution and handle
        await expect(postCard.getByText('Alice').first()).toBeVisible();
        await expect(postCard.getByText('@alice').first()).toBeVisible();

        // 6. Verify hashtag rendering
        await expect(postCard.getByText(hashtag).first()).toBeVisible();

        // 7. Verify persistence across page reload (database persistence verification)
        await page.reload();
        await page.waitForLoadState('networkidle');
        const reloadedCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniqueText }).first();
        await expect(reloadedCard).toBeVisible();

        // 8. Verify persistence on profile view
        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');
        const profileCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniqueText }).first();
        await expect(profileCard).toBeVisible();
    });
});
