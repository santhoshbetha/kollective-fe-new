import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Follow flow, verified end-to-end across two users.
 * Assumes seeds created: alice with >= 1 post, bob NOT yet following alice.
 */

// Helper: open a page as a specific seeded user
async function asUser(browser, storageState) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    await page.goto('/');
    // Allow websocket/timeline to settle after login
    await page.waitForLoadState('networkidle');
    return { context, page };
}

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('follow flow', () => {
    test('bob follows alice and sees her posts in his home timeline', async ({ browser }) => {
        // 1. Alice's baseline: her post exists on her own profile
        const alice = await asUser(browser, path.resolve(__dirname, '../.auth/alice.json'));
        await alice.page.goto('/profile/alice');
        await alice.page.waitForLoadState('networkidle');
        const firstPost = alice.page.locator('[data-testid="post-card"]').first();
        await expect(firstPost).toBeVisible();
        const postText = (await firstPost.locator('p').first().innerText().catch(() => '')) || 'Hello from';

        // Grab alice's handle for the follow step
        const aliceHandle = (await alice.page.locator('[data-testid="own-handle"]').first().innerText()).trim().replace('@', '');

        // 2. Bob searches for alice and follows her
        const bob = await asUser(browser, path.resolve(__dirname, '../.auth/bob.json'));
        const searchInput = bob.page.getByPlaceholder(/search/i);
        await searchInput.fill(aliceHandle);
        const searchResult = bob.page.getByText(`@${aliceHandle}`).first();
        if (await searchResult.isVisible({ timeout: 4000 }).catch(() => false)) {
            await searchResult.click();
        } else {
            await bob.page.goto(`/profile/${aliceHandle}`);
        }
        await bob.page.waitForLoadState('networkidle');

        // If bob was already following alice from a previous run, unfollow first to test cleanly
        const followActionBtn = bob.page.locator('button').filter({ hasText: /^follow(ing ✓)?$/i });
        await expect(followActionBtn).toBeVisible();

        if ((await followActionBtn.innerText()).includes('Following')) {
            const unfollowPromise = bob.page.waitForResponse((res) => res.url().includes('/relationships/toggle') && res.ok());
            await followActionBtn.click();
            await unfollowPromise;
            await expect(followActionBtn).toHaveText('Follow');
        }

        const followPromise = bob.page.waitForResponse((res) => res.url().includes('/relationships/toggle') && res.ok());
        await followActionBtn.click();
        await followPromise;
        await expect(followActionBtn).toHaveText('Following ✓');

        // 3. Alice's post now appears in bob's home timeline (proves backend fan-out)
        await bob.page.goto('/home');
        await bob.page.waitForLoadState('networkidle');
        const followingTab = bob.page.getByRole('button', { name: /^following$/i });
        if (await followingTab.isVisible({ timeout: 3000 }).catch(() => false)) {
            await followingTab.click();
            await bob.page.waitForLoadState('networkidle');
        }
        await expect(bob.page.getByText(postText).first()).toBeVisible();

        try { await alice.context.close(); } catch (_) {}
        try { await bob.context.close(); } catch (_) {}
    });

    test('alice gets a follower notification', async ({ browser }) => {
        const { context, page } = await asUser(browser, path.resolve(__dirname, '../.auth/alice.json'));
        const notifLink = page.getByRole('link', { name: /notifications/i });
        if (await notifLink.isVisible().catch(() => false)) {
            await notifLink.click();
        } else {
            await page.goto('/notifications');
        }
        await page.waitForLoadState('networkidle');
        await expect(page.getByText(/started following you|followed you/i).first()).toBeVisible();
        try { await context.close(); } catch (_) {}
    });
});
