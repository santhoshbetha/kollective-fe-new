import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Like (favorite) flow.
 * Assumes seeds: alice has a post; bob can view and interact with alice's post.
 * Runs order-dependent within the file; keep workers: 1.
 */

async function asUser(browser, storageState) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    return { context, page };
}

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('like flow', () => {
    test('bob likes alice\'s post; count updates and state persists', async ({ browser }) => {
        const bob = await asUser(browser, path.resolve(__dirname, '../.auth/bob.json'));
        await bob.page.goto('/profile/alice');
        await bob.page.waitForLoadState('networkidle');

        const post = bob.page.locator('[data-testid="post-card"]').first();
        await expect(post).toBeVisible();
        const postText = (await post.locator('p').first().innerText().catch(() => '')).trim();

        const likeButton = post.locator('button[title="Like"], button[title="Unlike"]').first();
        await expect(likeButton).toBeVisible();

        // If already liked from a prior manual run, unlike first to establish clean baseline
        if (await likeButton.evaluate((el) => el.classList.contains('text-primary-container'))) {
            const unlikePromise = bob.page.waitForResponse((res) => res.url().includes('/like') && res.ok());
            await likeButton.click();
            await unlikePromise;
            await expect(likeButton).not.toHaveClass(/text-primary-container/);
        }

        const countSpan = likeButton.locator('span').last();
        const countMatch = (await countSpan.innerText()).match(/\d+/);
        const beforeCount = countMatch ? parseInt(countMatch[0], 10) : 0;

        const likePromise = bob.page.waitForResponse((res) => res.url().includes('/like') && res.ok());
        await likeButton.click();
        const response = await likePromise;
        const json = await response.json().catch(() => ({}));

        // If the toggle returned unliked (because of a race or pre-existing state), click again to ensure it is liked
        if (json.has_liked === false) {
            const reLikePromise = bob.page.waitForResponse((res) => res.url().includes('/like') && res.ok());
            await likeButton.click();
            await reLikePromise;
        }

        await expect(likeButton).toHaveClass(/text-primary-container/);
        await expect(countSpan).toHaveText(String(beforeCount + 1));

        // Persists across reload (proves it's in Postgres, not just local state)
        await bob.page.reload();
        await bob.page.waitForLoadState('networkidle');
        const reloadedPost = postText
            ? bob.page.locator('[data-testid="post-card"]').filter({ hasText: postText }).first()
            : bob.page.locator('[data-testid="post-card"]').first();
        await expect(reloadedPost).toBeVisible();
        const reloadedLikeBtn = reloadedPost.locator('button[title="Like"], button[title="Unlike"]').first();
        await expect(reloadedLikeBtn).toHaveClass(/text-primary-container/);

        await bob.context.close();
    });

    test('alice receives a like notification', async ({ browser }) => {
        const { context, page } = await asUser(browser, path.resolve(__dirname, '../.auth/alice.json'));
        await page.goto('/notifications');
        await page.waitForLoadState('networkidle');
        await expect(page.getByText(/liked your post|favorited/i).first()).toBeVisible({ timeout: 15_000 });
        await context.close();
    });

    test('unlike restores the original state', async ({ browser }) => {
        const { context, page } = await asUser(browser, path.resolve(__dirname, '../.auth/bob.json'));
        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');

        const post = page.locator('[data-testid="post-card"]').first();
        await expect(post).toBeVisible();
        const likeButton = post.locator('button[title="Like"], button[title="Unlike"]').first();
        await expect(likeButton).toBeVisible();

        // Ensure post is in a liked state first so unlike can be tested reliably in isolation
        if (!await likeButton.evaluate((el) => el.classList.contains('text-primary-container'))) {
            const likePromise = page.waitForResponse((res) => res.url().includes('/like') && res.ok());
            await likeButton.click();
            const res = await likePromise;
            const json = await res.json().catch(() => ({}));
            if (json.has_liked === false) {
                const reLikePromise = page.waitForResponse((r) => r.url().includes('/like') && r.ok());
                await likeButton.click();
                await reLikePromise;
            }
            await expect(likeButton).toHaveClass(/text-primary-container/);
        }

        const countSpan = likeButton.locator('span').last();
        const countMatch = (await countSpan.innerText()).match(/\d+/);
        const beforeCount = countMatch ? parseInt(countMatch[0], 10) : 1;

        const unlikePromise = page.waitForResponse((res) => res.url().includes('/like') && res.ok());
        await likeButton.click();
        const res = await unlikePromise;
        const json = await res.json().catch(() => ({}));
        if (json.has_liked === true) {
            const reUnlikePromise = page.waitForResponse((r) => r.url().includes('/like') && r.ok());
            await likeButton.click();
            await reUnlikePromise;
        }

        await expect(likeButton).not.toHaveClass(/text-primary-container/);
        await expect(countSpan).toHaveText(String(Math.max(0, beforeCount - 1)));

        await context.close();
    });
});
