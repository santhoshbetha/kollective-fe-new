import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Reblog (boost) flow.
 * Assumes seeds: alice has a post; bob can view and reblog alice's post.
 */

async function asUser(browser, storageState) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    return { context, page };
}

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('reblog flow', () => {
    test('bob reblogs alice\'s post; it appears on his profile with attribution', async ({ browser }) => {
        const bob = await asUser(browser, path.resolve(__dirname, '../.auth/bob.json'));

        // Ensure bob's profile starts clean of any reblogs from prior interrupted runs
        await bob.page.goto('/profile/bob');
        await bob.page.waitForLoadState('networkidle');
        let existingBoost = bob.page.locator('[data-testid="post-card"]').filter({ hasText: /reblogged/i });
        while (await existingBoost.count() > 0) {
            const undoBtn = existingBoost.first().locator('button[title="Undo reblog"]');
            if (await undoBtn.isVisible()) {
                const undoRes = bob.page.waitForResponse((res) => res.url().includes('/reblog') && res.ok());
                await undoBtn.click();
                await undoRes;
                await bob.page.waitForLoadState('networkidle');
                existingBoost = bob.page.locator('[data-testid="post-card"]').filter({ hasText: /reblogged/i });
            } else {
                break;
            }
        }

        await bob.page.goto('/profile/alice');
        await bob.page.waitForLoadState('networkidle');

        const post = bob.page.locator('[data-testid="post-card"]').first();
        await expect(post).toBeVisible();
        const postText = (await post.locator('p').first().innerText().catch(() => '')).trim();

        const reblogButton = post.locator('button[title="Reblog"], button[title="Undo reblog"]');
        await expect(reblogButton).toBeVisible();

        // If already reblogged from a prior manual run, undo first to start clean
        const currentTitle = await reblogButton.getAttribute('title');
        const isCurrentlyReblogged = currentTitle === 'Undo reblog' ||
            (await reblogButton.evaluate((el) => el.classList.contains('text-emerald-500')));

        if (isCurrentlyReblogged) {
            const undoPromise = bob.page.waitForResponse((res) => res.url().includes('/reblog') && res.ok());
            await reblogButton.click();
            const res = await undoPromise;
            const json = await res.json().catch(() => ({}));
            if (json.action === 'reblogged') {
                const reUndo = bob.page.waitForResponse((r) => r.url().includes('/reblog') && r.ok());
                await reblogButton.click();
                await reUndo;
            }
            await expect(reblogButton).toHaveAttribute('title', 'Reblog');
            await expect(reblogButton).not.toHaveClass(/(^|\s)text-emerald-500(\s|$)/);
        }

        const reblogPromise = bob.page.waitForResponse((res) => res.url().includes('/reblog') && res.ok());
        await reblogButton.click();
        const res = await reblogPromise;
        const json = await res.json().catch(() => ({}));
        if (json.action === 'unreblogged') {
            const reReblog = bob.page.waitForResponse((r) => r.url().includes('/reblog') && r.ok());
            await reblogButton.click();
            await reReblog;
        }
        await expect(reblogButton).toHaveAttribute('title', 'Undo reblog');
        await expect(reblogButton).toHaveClass(/(^|\s)text-emerald-500(\s|$)/);

        // Reblog appears on bob's profile, attributed to alice
        await bob.page.goto('/profile/bob');
        await bob.page.waitForLoadState('networkidle');
        const boosted = postText
            ? bob.page.locator('[data-testid="post-card"]').filter({ hasText: postText }).first()
            : bob.page.locator('[data-testid="post-card"]').first();
        await expect(boosted).toBeVisible();
        await expect(boosted.getByText(/reblogged/i)).toBeVisible();
        await expect(boosted.getByText(/@alice|alice/i).first()).toBeVisible();

        try { await bob.context.close(); } catch (_) {}
    });

    test('reblog propagates: alice sees bob\'s boost on bob\'s profile', async ({ browser }) => {
        const { context, page } = await asUser(browser, path.resolve(__dirname, '../.auth/alice.json'));
        const postsPromise = page.waitForResponse((res) => res.url().includes('/api/v1/accounts/bob/posts') && res.ok()).catch(() => null);
        await page.goto('/profile/bob');
        await postsPromise;
        await page.waitForLoadState('networkidle');

        let boosted = page.locator('[data-testid="post-card"]').first();
        if (!await boosted.isVisible().catch(() => false)) {
            await page.reload();
            await page.waitForLoadState('networkidle');
            boosted = page.locator('[data-testid="post-card"]').first();
        }

        await expect(boosted).toBeVisible();
        await expect(boosted.getByText(/reblogged/i)).toBeVisible();
        try { await context.close(); } catch (_) {}
    });

    test('undo reblog removes it from bob\'s profile', async ({ browser }) => {
        const { context, page } = await asUser(browser, path.resolve(__dirname, '../.auth/bob.json'));
        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');

        const post = page.locator('[data-testid="post-card"]').first();
        await expect(post).toBeVisible();
        const postText = (await post.locator('p').first().innerText().catch(() => '')).trim();

        const reblogButton = post.locator('button[title="Undo reblog"], button[title="Reblog"]');
        await expect(reblogButton).toBeVisible();

        // Ensure post is in a reblogged state first so undo can be tested reliably in isolation
        const currentTitle = await reblogButton.getAttribute('title');
        const isCurrentlyReblogged = currentTitle === 'Undo reblog' ||
            (await reblogButton.evaluate((el) => el.classList.contains('text-emerald-500')));

        if (!isCurrentlyReblogged) {
            const reblogPromise = page.waitForResponse((res) => res.url().includes('/reblog') && res.ok());
            await reblogButton.click();
            const res = await reblogPromise;
            const json = await res.json().catch(() => ({}));
            if (json.action === 'unreblogged') {
                const reReblog = page.waitForResponse((r) => r.url().includes('/reblog') && r.ok());
                await reblogButton.click();
                await reReblog;
            }
            await expect(reblogButton).toHaveClass(/(^|\s)text-emerald-500(\s|$)/);
        }

        const undoPromise = page.waitForResponse((res) => res.url().includes('/reblog') && res.ok());
        await reblogButton.click();
        const undoRes = await undoPromise;
        const undoJson = await undoRes.json().catch(() => ({}));
        if (undoJson.action === 'reblogged') {
            const reUndo = page.waitForResponse((r) => r.url().includes('/reblog') && r.ok());
            await reblogButton.click();
            await reUndo;
        }
        await expect(reblogButton).toHaveAttribute('title', 'Reblog');
        await expect(reblogButton).not.toHaveClass(/(^|\s)text-emerald-500(\s|$)/);

        await page.goto('/profile/bob');
        await page.waitForLoadState('networkidle');
        if (postText) {
            await expect(page.locator('[data-testid="post-card"]').filter({ hasText: /reblogged/i }).filter({ hasText: postText })).toHaveCount(0);
        }
        await expect(page.locator('[data-testid="post-card"]').filter({ hasText: /reblogged/i })).toHaveCount(0);
        try { await context.close(); } catch (_) {}
    });
});
