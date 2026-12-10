import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Discussion & Consensus coverage for an Organize action.
 *
 * The repository's Playwright config matches spec.js files and the frontend is
 * JSX/JS-only, so this intentionally uses .spec.js rather than .spec.ts.
 */

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    viewport: { width: 1280, height: 1800 }
});

test.describe.serial('Organize Discussion & Consensus', () => {
    test('posts a contribution and persists it after reload', async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

        const contribution = `Neighborhood consensus proposal ${Date.now()}`;

        await page.goto('/organize', { waitUntil: 'domcontentloaded' });

        const card = page
            .locator('[data-testid="action-card"]')
            .filter({ hasText: 'Emergency Housing Protest' })
            .first();

        await expect(card).toBeVisible({ timeout: 15_000 });
        await card.getByTestId('action-card-body').click();

        await expect(page).toHaveURL(/\/organize\/.+/);
        await expect(page.getByRole('heading', { level: 1 })).toContainText(
            'Emergency Housing Protest'
        );

        await page.getByTestId('campaign-tab-discussion').click();
        await expect(page.getByTestId('discussion-section')).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Civic Assembly' })).toBeVisible();

        const input = page.getByTestId('campaign-comment-input');
        await expect(input).toBeVisible();
        await expect(input).toBeEnabled();

        await input.fill(contribution);

        const postPromise = page.waitForResponse(
            (res) =>
                res.url().includes('/events_comments/') &&
                res.url().includes('/comment') &&
                res.request().method() === 'POST'
        );

        await page.getByTestId('campaign-comment-submit').click();
        const postResponse = await postPromise;
        expect(postResponse.status()).toBeLessThan(400);

        await expect(page.getByText(contribution)).toBeVisible({ timeout: 15_000 });

        await page.reload({ waitUntil: 'domcontentloaded' });

        await expect(page.getByRole('heading', { level: 1 })).toContainText(
            'Emergency Housing Protest',
            { timeout: 20_000 }
        );

        await page.getByTestId('campaign-tab-discussion').click();
        await expect(page.getByTestId('discussion-section')).toBeVisible();
        await expect(page.getByText(contribution)).toBeVisible({ timeout: 15_000 });
    });
});
