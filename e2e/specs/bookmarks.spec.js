import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ALICE_AUTH = path.resolve(__dirname, '../.auth/alice.json');
const BOB_AUTH = path.resolve(__dirname, '../.auth/bob.json');

/**
 * Helper to launch an isolated browser context for a specific user session.
 */
async function asUser(browser, storageState) {
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    return { context, page };
}

/**
 * Ensures a post begins in an unbookmarked state before a test runs.
 */
async function ensureUnbookmarked(page, postCard) {
    const bookmarkBtn = postCard.locator('[data-testid="bookmark-btn"]').first();
    await expect(bookmarkBtn).toBeVisible();
    const isBookmarked = await bookmarkBtn.evaluate((el) => el.classList.contains('active-bookmarked'));
    if (isBookmarked) {
        const unbookmarkPromise = page.waitForResponse(
            (res) => res.url().includes('/bookmark') && res.ok()
        );
        await bookmarkBtn.click();
        await unbookmarkPromise;
        await expect(bookmarkBtn).not.toHaveClass(/active-bookmarked/);
    }
}

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('Post Bookmarking Feature Lifecycle', () => {

    test('Scenario 1 & 6: Interactive Toggle Mechanics and Network Mutation Safety', async ({ browser }) => {
        const { context, page } = await asUser(browser, ALICE_AUTH);

        // 1. Navigate to Alice's profile to locate a stable post
        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');

        const postCard = page.locator('[data-testid="post-card"]').first();
        await expect(postCard).toBeVisible();

        // Ensure baseline unbookmarked state
        await ensureUnbookmarked(page, postCard);

        const bookmarkBtn = postCard.locator('[data-testid="bookmark-btn"]').first();
        const bookmarkIcon = bookmarkBtn.locator('[data-testid="bookmark-icon"]');

        // Verify initial default unbookmarked state
        await expect(bookmarkBtn).toHaveAttribute('title', 'Bookmark');
        await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'false');
        await expect(bookmarkBtn).not.toHaveClass(/active-bookmarked/);
        await expect(bookmarkBtn).toHaveClass(/text-text-secondary/);

        const initialFill = await bookmarkIcon.evaluate(
            (el) => el.style.fontVariationSettings || window.getComputedStyle(el).fontVariationSettings
        );
        expect(initialFill).toMatch(/'FILL' 0|"FILL" 0/);

        // Network & Mutation Safety Intercept: First Click (Bookmark Mutation)
        let capturedRequest = null;
        const bookmarkPromise = page.waitForResponse(async (res) => {
            if (res.url().includes('/bookmark') && res.ok()) {
                capturedRequest = res.request();
                return true;
            }
            return false;
        });

        // 2. Perform first click to bookmark the post
        await bookmarkBtn.click();
        const bookmarkResponse = await bookmarkPromise;
        expect(bookmarkResponse.status()).toBe(200);

        // Assert Mutation Safety: Authenticated POST/DELETE (NEVER unsafe GET)
        expect(capturedRequest).not.toBeNull();
        expect(capturedRequest.method()).toBe('POST');
        const headers = capturedRequest.headers();
        expect(headers['authorization']).toMatch(/^Bearer\s.+/i);
        expect(headers['x-active-account-id']).toBeDefined();

        const bookmarkJson = await bookmarkResponse.json().catch(() => ({}));
        expect(bookmarkJson.status).toBe('success');

        // 3. Verify visual active state after bookmarking
        await expect(bookmarkBtn).toHaveAttribute('title', 'Bookmarked');
        await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'true');
        await expect(bookmarkBtn).toHaveClass(/active-bookmarked/);
        await expect(bookmarkBtn).toHaveClass(/text-amber-500/);

        const activeFill = await bookmarkIcon.evaluate(
            (el) => el.style.fontVariationSettings || window.getComputedStyle(el).fontVariationSettings
        );
        expect(activeFill).toMatch(/'FILL' 1|"FILL" 1/);

        // 4. Perform second click to revert/unbookmark the post
        const revertPromise = page.waitForResponse(
            (res) => res.url().includes('/bookmark') && res.ok()
        );
        await bookmarkBtn.click();
        const revertResponse = await revertPromise;
        expect(revertResponse.status()).toBe(200);

        // Verify reversion to default unbookmarked state
        await expect(bookmarkBtn).toHaveAttribute('title', 'Bookmark');
        await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'false');
        await expect(bookmarkBtn).not.toHaveClass(/active-bookmarked/);

        const revertedFill = await bookmarkIcon.evaluate(
            (el) => el.style.fontVariationSettings || window.getComputedStyle(el).fontVariationSettings
        );
        expect(revertedFill).toMatch(/'FILL' 0|"FILL" 0/);

        await context.close();
    });

    test('Scenario 2: State Persistence Across Browser Reloads', async ({ browser }) => {
        const { context, page } = await asUser(browser, ALICE_AUTH);

        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');

        const postCard = page.locator('[data-testid="post-card"]').first();
        await expect(postCard).toBeVisible();
        await ensureUnbookmarked(page, postCard);

        const bookmarkBtn = postCard.locator('[data-testid="bookmark-btn"]').first();
        const bookmarkIcon = bookmarkBtn.locator('[data-testid="bookmark-icon"]');

        // Bookmark the post
        const bookmarkPromise = page.waitForResponse((res) => res.url().includes('/bookmark') && res.ok());
        await bookmarkBtn.click();
        await bookmarkPromise;

        await expect(bookmarkBtn).toHaveClass(/active-bookmarked/);
        await expect(bookmarkBtn).toHaveAttribute('title', 'Bookmarked');

        // 1. Perform complete browser window reload
        await page.reload();
        await page.waitForLoadState('networkidle');

        // Verify active bookmark state survives the refresh
        const reloadedPost = page.locator('[data-testid="post-card"]').first();
        await expect(reloadedPost).toBeVisible();
        const reloadedBtn = reloadedPost.locator('[data-testid="bookmark-btn"]').first();
        const reloadedIcon = reloadedBtn.locator('[data-testid="bookmark-icon"]');

        await expect(reloadedBtn).toHaveClass(/active-bookmarked/);
        await expect(reloadedBtn).toHaveAttribute('title', 'Bookmarked');
        await expect(reloadedBtn).toHaveAttribute('aria-pressed', 'true');
        await expect(reloadedBtn).toHaveClass(/text-amber-500/);

        const persistedFill = await reloadedIcon.evaluate(
            (el) => el.style.fontVariationSettings || window.getComputedStyle(el).fontVariationSettings
        );
        expect(persistedFill).toMatch(/'FILL' 1|"FILL" 1/);

        // 2. Unbookmark the post and reload again
        const unbookmarkPromise = page.waitForResponse((res) => res.url().includes('/bookmark') && res.ok());
        await reloadedBtn.click();
        await unbookmarkPromise;

        await expect(reloadedBtn).not.toHaveClass(/active-bookmarked/);

        await page.reload();
        await page.waitForLoadState('networkidle');

        // Verify unbookmarked state survives the refresh
        const finalPost = page.locator('[data-testid="post-card"]').first();
        await expect(finalPost).toBeVisible();
        const finalBtn = finalPost.locator('[data-testid="bookmark-btn"]').first();
        const finalIcon = finalBtn.locator('[data-testid="bookmark-icon"]');

        await expect(finalBtn).not.toHaveClass(/active-bookmarked/);
        await expect(finalBtn).toHaveAttribute('title', 'Bookmark');
        await expect(finalBtn).toHaveAttribute('aria-pressed', 'false');

        const finalFill = await finalIcon.evaluate(
            (el) => el.style.fontVariationSettings || window.getComputedStyle(el).fontVariationSettings
        );
        expect(finalFill).toMatch(/'FILL' 0|"FILL" 0/);

        await context.close();
    });

    test('Scenario 3: Multi-User Isolation Bound', async ({ browser }) => {
        // Session A: Alice
        const aliceSession = await asUser(browser, ALICE_AUTH);
        await aliceSession.page.goto('/profile/alice');
        await aliceSession.page.waitForLoadState('networkidle');

        const alicePost = aliceSession.page.locator('[data-testid="post-card"]').first();
        await expect(alicePost).toBeVisible();
        await ensureUnbookmarked(aliceSession.page, alicePost);

        const aliceBtn = alicePost.locator('[data-testid="bookmark-btn"]').first();

        // Alice bookmarks her post
        const aliceBookmarkPromise = aliceSession.page.waitForResponse(
            (res) => res.url().includes('/bookmark') && res.ok()
        );
        await aliceBtn.click();
        await aliceBookmarkPromise;
        await expect(aliceBtn).toHaveClass(/active-bookmarked/);

        // Session B: Bob in separate browser context
        const bobSession = await asUser(browser, BOB_AUTH);
        await bobSession.page.goto('/profile/alice');
        await bobSession.page.waitForLoadState('networkidle');

        const bobViewOfPost = bobSession.page.locator('[data-testid="post-card"]').first();
        await expect(bobViewOfPost).toBeVisible();
        const bobBtn = bobViewOfPost.locator('[data-testid="bookmark-btn"]').first();
        const bobIcon = bobBtn.locator('[data-testid="bookmark-icon"]');

        // Isolation Assertion: Alice's bookmark is hidden from Bob!
        await expect(bobBtn).not.toHaveClass(/active-bookmarked/);
        await expect(bobBtn).toHaveAttribute('title', 'Bookmark');
        await expect(bobBtn).toHaveAttribute('aria-pressed', 'false');

        const bobFill = await bobIcon.evaluate(
            (el) => el.style.fontVariationSettings || window.getComputedStyle(el).fontVariationSettings
        );
        expect(bobFill).toMatch(/'FILL' 0|"FILL" 0/);

        // Bob bookmarks the post independently
        const bobBookmarkPromise = bobSession.page.waitForResponse(
            (res) => res.url().includes('/bookmark') && res.ok()
        );
        await bobBtn.click();
        await bobBookmarkPromise;
        await expect(bobBtn).toHaveClass(/active-bookmarked/);

        // Bob unbookmarks the post independently
        const bobUnbookmarkPromise = bobSession.page.waitForResponse(
            (res) => res.url().includes('/bookmark') && res.ok()
        );
        await bobBtn.click();
        await bobUnbookmarkPromise;
        await expect(bobBtn).not.toHaveClass(/active-bookmarked/);

        // Verification: Alice's session remains bookmarked throughout Bob's interactions
        await aliceSession.page.reload();
        await aliceSession.page.waitForLoadState('networkidle');
        const refreshedAlicePost = aliceSession.page.locator('[data-testid="post-card"]').first();
        const refreshedAliceBtn = refreshedAlicePost.locator('[data-testid="bookmark-btn"]').first();
        await expect(refreshedAliceBtn).toHaveClass(/active-bookmarked/);

        // Clean up Alice's bookmark
        await ensureUnbookmarked(aliceSession.page, refreshedAlicePost);

        await bobSession.context.close();
        await aliceSession.context.close();
    });

    test('Scenario 4: Discovery & Navigation Recovery via Saved Bookmarks Feed', async ({ browser }) => {
        const { context, page } = await asUser(browser, ALICE_AUTH);

        // 1. Navigate to Alice's profile to bookmark a post
        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');

        const postCard = page.locator('[data-testid="post-card"]').first();
        await expect(postCard).toBeVisible();
        await ensureUnbookmarked(page, postCard);

        const postText = (await postCard.locator('p, .break-words').first().innerText().catch(() => '')).trim();

        // Bookmark the post
        const bookmarkPromise = page.waitForResponse((res) => res.url().includes('/bookmark') && res.ok());
        const bookmarkBtn = postCard.locator('[data-testid="bookmark-btn"]').first();
        await bookmarkBtn.click();
        await bookmarkPromise;
        await expect(bookmarkBtn).toHaveClass(/active-bookmarked/);

        // 2. Discover UI path: Navigate via desktop sidebar navigation link to "/bookmarks"
        const bookmarksNavLink = page.locator('aside a[href="/bookmarks"]').first();
        await expect(bookmarksNavLink).toBeVisible();
        await bookmarksNavLink.click();

        await page.waitForLoadState('networkidle');
        await expect(page).toHaveURL(/\/bookmarks/);

        // Verify Bookmarks Page rendered
        const bookmarksPage = page.locator('[data-testid="bookmarks-page"]');
        await expect(bookmarksPage).toBeVisible();
        await expect(page.getByRole('heading', { name: /saved posts/i })).toBeVisible();

        // Verify bookmarked post renders accurately inside the bookmarks feed
        const bookmarksFeed = page.locator('[data-testid="bookmarks-feed"]');
        await expect(bookmarksFeed).toBeVisible();

        const savedPostCard = bookmarksFeed.locator('[data-testid="post-card"]').first();
        await expect(savedPostCard).toBeVisible();
        if (postText) {
            await expect(savedPostCard).toContainText(postText.substring(0, 30));
        }

        // Verify the post's bookmark button displays active state inside the bookmarks feed
        const feedBookmarkBtn = savedPostCard.locator('[data-testid="bookmark-btn"]').first();
        await expect(feedBookmarkBtn).toHaveClass(/active-bookmarked/);

        // 3. Unbookmark the post directly from the bookmarks collection view
        const unbookmarkPromise = page.waitForResponse((res) => res.url().includes('/bookmark') && res.ok());
        await feedBookmarkBtn.click();
        await unbookmarkPromise;

        // Verify post disappears from the feed and empty state appears
        const emptyState = page.locator('[data-testid="no-bookmarks-found"]');
        await expect(emptyState).toBeVisible();
        await expect(emptyState.getByText(/no saved posts found/i)).toBeVisible();

        // 4. Persistence across reload on the /bookmarks page
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('[data-testid="no-bookmarks-found"]')).toBeVisible();

        await context.close();
    });

    test('Scenario 5: Counter Integrity and Privacy Verification', async ({ browser }) => {
        const { context, page } = await asUser(browser, ALICE_AUTH);

        await page.goto('/profile/alice');
        await page.waitForLoadState('networkidle');

        const postCard = page.locator('[data-testid="post-card"]').first();
        await expect(postCard).toBeVisible();

        const bookmarkBtn = postCard.locator('[data-testid="bookmark-btn"]').first();
        await expect(bookmarkBtn).toBeVisible();

        // Verification: Bookmarks are strictly private saved items;
        // The bookmark trigger must NOT display or leak a public numerical count.
        const bookmarkBtnText = (await bookmarkBtn.innerText()).trim();
        expect(bookmarkBtnText).toBe('bookmark');
        expect(bookmarkBtnText).not.toMatch(/\d+/);

        // Verify bookmark button layout consists only of the icon without a counter node
        await expect(bookmarkBtn.locator('[data-testid="bookmark-icon"]')).toBeVisible();
        expect(await bookmarkBtn.locator('span').count()).toBe(1);

        // Compare with public engagement buttons (e.g. Like) which feature explicit numeric count indicators
        const likeBtn = postCard.locator('button[title="Like"]').first();
        await expect(likeBtn).toBeVisible();
        const likeCountSpan = likeBtn.locator('span').last();
        const likeCountText = (await likeCountSpan.innerText()).trim();
        expect(likeCountText).toMatch(/\d+/);

        await context.close();
    });
});
