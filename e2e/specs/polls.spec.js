import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');
const bobAuth = path.resolve(__dirname, '../.auth/bob.json');

/**
 * Helper to launch an isolated authenticated browser context for a seeded user.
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

test.describe.serial('Polls Feature Lifecycle', () => {
    const timestamp = Date.now();
    const pathAQuestion = `Modal Poll #${timestamp}: Best Backend Framework?`;
    const pathBQuestion = `Page Poll #${timestamp}: Best Frontend Framework?`;

    test('Path A: Create poll through existing post modal and verify timeline rendering', async ({ browser }) => {
        const alice = await asUser(browser, aliceAuth);
        try {
            await alice.page.goto('/');
            await alice.page.waitForLoadState('networkidle');

            // 1. Open the post modal via 'Voice In'
            const voiceInBtn = alice.page.getByRole('button', { name: /voice in/i });
            await expect(voiceInBtn).toBeVisible({ timeout: 15_000 });
            await voiceInBtn.click();

            // 2. Toggle the poll composer inside the modal
            const pollToggleBtn = alice.page.getByTitle('Create Poll');
            await expect(pollToggleBtn).toBeVisible();
            await pollToggleBtn.click();

            // 3. Fill the poll question
            const textarea = alice.page.getByPlaceholder(/what would you like to ask the kollective/i);
            await expect(textarea).toBeVisible();
            await textarea.fill(pathAQuestion);

            // 4. Fill Option 1 and Option 2
            const opt1 = alice.page.getByPlaceholder('Choice option 1');
            const opt2 = alice.page.getByPlaceholder('Choice option 2');
            await expect(opt1).toBeVisible();
            await expect(opt2).toBeVisible();
            await opt1.fill('Elixir / Phoenix');
            await opt2.fill('Node / Express');

            // 5. Add Option 3
            const addOptionBtn = alice.page.getByRole('button', { name: /add option/i });
            await expect(addOptionBtn).toBeVisible();
            await addOptionBtn.click();

            const opt3 = alice.page.getByPlaceholder('Choice option 3');
            await expect(opt3).toBeVisible();
            await opt3.fill('Go / Chi');

            // 6. Broadcast the post with the poll
            const broadcastBtn = alice.page.getByRole('button', { name: /broadcast/i });
            await expect(broadcastBtn).toBeEnabled();
            const postResponsePromise = alice.page.waitForResponse((res) => res.url().includes('/posts') && res.status() < 400);
            await broadcastBtn.click();
            await postResponsePromise;

            // Wait for composer modal to close
            await expect(alice.page.locator('textarea[placeholder*="what would you like to ask the kollective" i]')).toHaveCount(0, { timeout: 10_000 });

            // 7. Verify the poll renders seamlessly on the home timeline as a valid post
            const postCard = alice.page.locator('article, [data-testid="post-card"]').filter({ hasText: pathAQuestion }).first();
            if (!await postCard.isVisible({ timeout: 5000 }).catch(() => false)) {
                await alice.page.reload();
                await alice.page.waitForLoadState('networkidle');
            }
            await expect(postCard).toBeVisible({ timeout: 15_000 });

            // Verify poll question and options appear inside the timeline post
            await expect(postCard.getByText('Elixir / Phoenix').first()).toBeVisible();
            await expect(postCard.getByText('Node / Express').first()).toBeVisible();
            await expect(postCard.getByText('Go / Chi').first()).toBeVisible();
            await expect(postCard.getByText(/0 votes cast/i).first()).toBeVisible();
        } finally {
            await alice.context.close();
        }
    });

    test('Path B: Create poll via dedicated /polls/create page and verify on /polls and timeline', async ({ browser }) => {
        const alice = await asUser(browser, aliceAuth);
        try {
            // 1. Navigate to the main polls page
            await alice.page.goto('/polls');
            await alice.page.waitForLoadState('networkidle');

            // 2. Click "Create Poll" to navigate to /polls/create
            const createPollBtn = alice.page.getByRole('button', { name: /create poll/i });
            await expect(createPollBtn).toBeVisible({ timeout: 15_000 });
            await createPollBtn.click();

            await expect(alice.page).toHaveURL(/\/polls\/create/);

            // 3. Fill question and options on the dedicated creation form
            const questionTextarea = alice.page.getByPlaceholder(/what would you like to ask the kollective/i);
            await expect(questionTextarea).toBeVisible();
            await questionTextarea.fill(pathBQuestion);

            const opt1 = alice.page.getByPlaceholder(/enter choice 1/i);
            const opt2 = alice.page.getByPlaceholder(/enter choice 2/i);
            await opt1.fill('React & Vite');
            await opt2.fill('SvelteKit');

            // Add a third option
            const addOptBtn = alice.page.getByRole('button', { name: /add option/i });
            await addOptBtn.click();
            const opt3 = alice.page.getByPlaceholder(/enter choice 3/i);
            await expect(opt3).toBeVisible();
            await opt3.fill('Next.js');

            // Select Target Audience: Country (Countrywide Stream)
            const audienceSelect = alice.page.locator('select').nth(1);
            if (await audienceSelect.isVisible().catch(() => false)) {
                await audienceSelect.selectOption('Country');
            }

            // 4. Submit the poll
            const submitBtn = alice.page.getByRole('button', { name: /create poll/i });
            await expect(submitBtn).toBeEnabled();
            await submitBtn.click();

            // 5. Verifies redirection to /polls
            await expect(alice.page).toHaveURL(/\/polls/);
            await alice.page.waitForLoadState('networkidle');

            // 6. Switch to 'United States' tab on /polls to see the created poll
            const countryTab = alice.page.getByRole('button', { name: /united states|country/i }).first();
            await expect(countryTab).toBeVisible({ timeout: 15_000 });
            await countryTab.click();

            const pollCard = alice.page.locator('article').filter({ hasText: pathBQuestion }).first();
            await expect(pollCard).toBeVisible({ timeout: 15_000 });
            await expect(pollCard.getByText('React & Vite').first()).toBeVisible();
            await expect(pollCard.getByText('SvelteKit').first()).toBeVisible();
            await expect(pollCard.getByText('Next.js').first()).toBeVisible();

            // 7. Verify the poll from Path B also renders on the home timeline
            await alice.page.goto('/');
            await alice.page.waitForLoadState('networkidle');
            const timelinePost = alice.page.locator('article, [data-testid="post-card"]').filter({ hasText: pathBQuestion }).first();
            await expect(timelinePost).toBeVisible({ timeout: 15_000 });
            await expect(timelinePost.getByText('React & Vite').first()).toBeVisible();
        } finally {
            await alice.context.close();
        }
    });

    test('The Polls Page: Lists existing polls and distinguishes user own polls', async ({ browser }) => {
        const alice = await asUser(browser, aliceAuth);
        try {
            await alice.page.goto('/polls');
            await alice.page.waitForLoadState('networkidle');

            // Switch to United States country tab where our created polls are located
            const countryTab = alice.page.getByRole('button', { name: /united states|country/i }).first();
            await expect(countryTab).toBeVisible({ timeout: 15_000 });
            await countryTab.click();

            // Verify Alice's poll card is listed
            const pollCard = alice.page.locator('article').filter({ hasText: pathBQuestion }).first();
            await expect(pollCard).toBeVisible({ timeout: 15_000 });

            // Verify visual distinction: Author handle @alice and "My Poll" badge
            await expect(pollCard.getByText('@alice').first()).toBeVisible();
            await expect(pollCard.getByText(/my poll/i).first()).toBeVisible();
        } finally {
            await alice.context.close();
        }
    });

    test('Multi-User Voting Flow: Bob votes on Alice poll, metrics update, and duplicate votes rejected', async ({ browser }) => {
        const bob = await asUser(browser, bobAuth);
        try {
            await bob.page.goto('/polls');
            await bob.page.waitForLoadState('networkidle');

            // Switch to United States country tab
            const countryTab = bob.page.getByRole('button', { name: /united states|country/i }).first();
            await expect(countryTab).toBeVisible({ timeout: 15_000 });
            await countryTab.click();

            // Find Alice's Path B poll
            const pollCard = bob.page.locator('article').filter({ hasText: pathBQuestion }).first();
            await expect(pollCard).toBeVisible({ timeout: 15_000 });

            // Verify Bob does NOT see "My Poll" badge on Alice's poll
            await expect(pollCard.getByText(/my poll/i)).not.toBeVisible();

            // Verify initial state: 0 votes cast
            await expect(pollCard.getByText(/0 votes cast/i).first()).toBeVisible();

            // "Cast Vote" button should be disabled before selecting an option
            const castVoteBtn = pollCard.getByRole('button', { name: /cast vote/i });
            await expect(castVoteBtn).toBeDisabled();

            // Select Option 1 ("React & Vite")
            const opt1Btn = pollCard.locator('button').filter({ hasText: 'React & Vite' }).first();
            await opt1Btn.click();

            // "Cast Vote" button should now be enabled
            await expect(castVoteBtn).toBeEnabled();

            // Intercept backend vote response to validate endpoint and Bearer auth headers
            let voteRequestHeaders = null;
            let pollIdFromReq = null;
            bob.page.on('request', (req) => {
                if (req.url().includes('/polls/') && req.url().includes('/vote') && req.method() === 'POST') {
                    voteRequestHeaders = req.headers();
                    const match = req.url().match(/\/polls\/([^/]+)\/votes?/);
                    if (match) pollIdFromReq = match[1];
                }
            });

            const votePromise = bob.page.waitForResponse(
                (res) => res.url().includes('/polls/') && res.url().includes('/vote') && res.ok()
            );

            await castVoteBtn.click();
            await votePromise;

            // Validate authentic Bearer authorization header was transmitted
            expect(voteRequestHeaders).not.toBeNull();
            expect(voteRequestHeaders['authorization']).toMatch(/^Bearer\s+/);

            // 1. Verify vote counts and percentage calculations update immediately in the UI
            await expect(pollCard.getByText(/1 votes cast/i).first()).toBeVisible({ timeout: 10_000 });
            await expect(pollCard.getByText('100%').first()).toBeVisible();

            // 2. Verify UI constraint: Bob cannot vote again (Cast Vote is replaced by Voted badge)
            await expect(pollCard.getByRole('button', { name: /cast vote/i })).not.toBeVisible();
            await expect(pollCard.getByText('Voted').first()).toBeVisible();

            // 3. Enforce backend constraint: Assert Bob cannot vote twice via duplicate API call
            const duplicateVoteResult = await bob.page.evaluate(async (targetPollId) => {
                const authMatrix = JSON.parse(localStorage.getItem('kollective-auth-secure-matrix') || '{}');
                const token = authMatrix?.state?.token || localStorage.getItem('auth_token') || localStorage.getItem('user_token');
                const activeAccount = authMatrix?.state?.activeAccount;

                const res = await fetch(`/api/v1/polls/${targetPollId}/votes`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                        'X-Active-Account-Id': activeAccount?.id || ''
                    },
                    body: JSON.stringify({ choices: [1] })
                });

                return { status: res.status, body: await res.json() };
            }, pollIdFromReq);

            expect(duplicateVoteResult.status).toBe(422);
            expect(duplicateVoteResult.body.error).toBe('Already voted');
        } finally {
            await bob.context.close();
        }
    });

    test('Persistence & Integrity: Votes survive reload and appear under My Votes tab filter', async ({ browser }) => {
        const bob = await asUser(browser, bobAuth);
        try {
            await bob.page.goto('/polls');
            await bob.page.waitForLoadState('networkidle');

            // Switch to United States country tab
            const countryTab = bob.page.getByRole('button', { name: /united states|country/i }).first();
            await expect(countryTab).toBeVisible({ timeout: 15_000 });
            await countryTab.click();

            // 1. Reload the page to test persistence
            await bob.page.reload();
            await bob.page.waitForLoadState('networkidle');

            // Switch to United States tab again after reload if needed
            await expect(countryTab).toBeVisible({ timeout: 15_000 });
            await countryTab.click();

            // Verify Alice's poll card still retains results and Voted badge
            const pollCard = bob.page.locator('article').filter({ hasText: pathBQuestion }).first();
            await expect(pollCard).toBeVisible({ timeout: 15_000 });
            await expect(pollCard.getByText(/1 votes cast/i).first()).toBeVisible();
            await expect(pollCard.getByText('100%').first()).toBeVisible();
            await expect(pollCard.getByText('Voted').first()).toBeVisible();

            // 2. Verify the poll is listed under the "My Votes" filter tab
            const myVotesTab = bob.page.getByRole('button', { name: 'My Votes', exact: true });
            await expect(myVotesTab).toBeVisible();
            await myVotesTab.click();

            const myVotedPollCard = bob.page.locator('article').filter({ hasText: pathBQuestion }).first();
            await expect(myVotedPollCard).toBeVisible({ timeout: 10_000 });
            await expect(myVotedPollCard.getByText('Voted').first()).toBeVisible();
        } finally {
            await bob.context.close();
        }

        // 3. Verify Alice sees the updated vote results from Bob
        const alice = await asUser(browser, aliceAuth);
        try {
            await alice.page.goto('/polls');
            await alice.page.waitForLoadState('networkidle');

            const countryTab = alice.page.getByRole('button', { name: /united states|country/i }).first();
            await expect(countryTab).toBeVisible({ timeout: 15_000 });
            await countryTab.click();

            const pollCard = alice.page.locator('article').filter({ hasText: pathBQuestion }).first();
            await expect(pollCard).toBeVisible({ timeout: 15_000 });
            await expect(pollCard.getByText(/1 votes cast/i).first()).toBeVisible();
            await expect(pollCard.getByText(/my poll/i).first()).toBeVisible();

            // Also check timeline reflects the vote results
            await alice.page.goto('/');
            await alice.page.waitForLoadState('networkidle');
            const timelinePost = alice.page.locator('article, [data-testid="post-card"]').filter({ hasText: pathBQuestion }).first();
            await expect(timelinePost).toBeVisible({ timeout: 15_000 });
            await expect(timelinePost.getByText(/1 votes cast/i).first()).toBeVisible();
        } finally {
            await alice.context.close();
        }
    });
});
