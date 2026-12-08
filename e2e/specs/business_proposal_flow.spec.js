import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Business & Proposal Life-Cycle Validation Matrix
 *
 * Covers the regressions fixed in this iteration:
 *  1. Proposal composer collects the strategic metadata block
 *     (implementation strategy, looking for, project milestones, cooperative model)
 *     and the values round-trip to the proposal detail page.
 *  2. Back-navigation from a proposal detail page keeps the parent dashboard
 *     pinned to the "Business Proposals" pane (never the "Businesses" default).
 *  3. The anti-monopoly guidance banner stays legible under the light theme.
 *
 * The Business Card "Contact" deep-link is covered by the Vitest spec
 * `src/features/businesses/businessNavigationFlow.test.jsx`.
 *
 * Deterministic user location: Austin, TX (30.2672, -97.7431) — matches the
 * seeded location of alice, so the freshly created proposal stays inside the
 * 100-mile scope filter.
 */

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    geolocation: { latitude: 30.2672, longitude: -97.7431 },
    permissions: ['geolocation'],
    viewport: { width: 1280, height: 2600 },
});

test.beforeEach(async ({}, testInfo) => {
    // Shared seeded DB, serial execution → run once under the alice project only.
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe.serial('Business and Proposal Life-Cycle Validation Matrix', () => {
    test('verifies proposal parameter creation, back-navigation tab persistence, and light-mode banner styling', async ({ page }) => {
        const runId = Date.now().toString().slice(-7);
        const proposalTitle = `Neighborhood Tool Library ${runId}`;

        const implementationStrategy = 'Decentralized distribution nodes across three district garages.';
        const lookingFor = 'Cooperative farm partners, licensed electrician';
        const projectMilestones = 'Q1 Node Setup, Q2 Launch';
        const cooperativeModel = 'Equal equity share model with one-member-one-vote governance.';

        // 1. DASHBOARD BASELINE — the proposals pane is reachable and active.
        await page.goto('/businesses');
        await expect(page.getByTestId('tab-businesses-btn')).toBeVisible({ timeout: 30_000 });

        const proposalsTab = page.getByTestId('tab-proposals-btn');
        await proposalsTab.click();
        await expect(proposalsTab).toHaveAttribute('data-state', 'active');
        await expect(page.getByRole('heading', { name: /business proposals/i })).toBeVisible();

        // Anti-monopoly guidance banner renders above the proposal stream.
        await expect(page.getByTestId('anti-monopoly-banner')).toBeVisible();

        // 2. LAUNCH THE PROPOSAL COMPOSER.
        await page.getByTestId('post-entity-btn').click();
        await expect(page).toHaveURL(/\/businesses\/propose/, { timeout: 20_000 });
        await expect(page.getByRole('heading', { name: /new business proposal/i })).toBeVisible();

        // 3. FILL EXTENDED STRATEGY METADATA FIELDS.
        await page.locator('input[name="title"]').fill(proposalTitle);
        await page.locator('textarea[name="description"]').fill(
            'A member-owned lending library for tools and shared workshop space.'
        );
        await page.locator('input[name="location"]').fill('Austin, TX');
        await page.locator('input[name="endorsementThreshold"]').fill('25');

        await page.locator('textarea[name="implementation_strategy"]').fill(implementationStrategy);
        await page.locator('textarea[name="looking_for"]').fill(lookingFor);
        await page.locator('textarea[name="project_milestones"]').fill(projectMilestones);
        await page.locator('textarea[name="cooperative_model"]').fill(cooperativeModel);

        // 4. SUBMIT — real backend write, no mocks.
        await page.getByTestId('submit-proposal-btn').click();

        // Redirect target must land on the dashboard with the proposals pane pinned.
        await expect(page).toHaveURL(/\/businesses$/, { timeout: 30_000 });
        await expect(page.getByTestId('tab-proposals-btn')).toHaveAttribute('data-state', 'active');

        // 5. OPEN THE NEWLY CREATED PROPOSAL DETAIL PAGE.
        const proposalCard = page
            .locator('[data-testid="proposal-card"]')
            .filter({ hasText: proposalTitle })
            .first();
        await expect(proposalCard).toBeVisible({ timeout: 30_000 });
        await proposalCard.click();

        await expect(page).toHaveURL(/\/proposals\/[^/]+$/, { timeout: 30_000 });
        await expect(page.getByTestId('proposal-details-title')).toHaveText(proposalTitle, { timeout: 20_000 });

        // Strategic metadata persisted through the JSONB metadata column.
        await expect(page.getByText(implementationStrategy)).toBeVisible();
        await expect(page.getByText(cooperativeModel)).toBeVisible();
        await expect(page.getByText('Cooperative farm partners')).toBeVisible();
        await expect(page.getByText('Q1 Node Setup')).toBeVisible();
        await expect(page.getByText('Q2 Launch')).toBeVisible();

        // 6. CRITICAL REGRESSION ASSERTION — back navigation keeps the proposals tab.
        await page.getByTestId('back-to-businesses-btn').click();
        await expect(page).toHaveURL(/\/businesses$/, { timeout: 20_000 });
        await expect(page.getByTestId('tab-proposals-btn')).toHaveAttribute('data-state', 'active');
        await expect(page.getByTestId('anti-monopoly-banner')).toBeVisible();

        // 7. LIGHT-MODE CONTRAST BOUNDARY CHECKS.
        await page.emulateMedia({ colorScheme: 'light' });
        await page.getByTestId('theme-toggle-btn').click();

        await expect(page.locator('html')).toHaveClass(/light/, { timeout: 10_000 });
        await expect(page.locator('html')).not.toHaveClass(/dark/);

        // The dark variant must no longer be active anywhere in the tree.
        await expect.poll(
            () => page.evaluate(() => document.querySelectorAll('.dark').length),
            { timeout: 10_000 }
        ).toBe(0);

        const banner = page.getByTestId('anti-monopoly-banner');
        await expect(banner).toBeVisible();
        await expect(banner).toHaveClass(/bg-amber-50/);

        // Resolve a normalized luminance for the banner surface + heading so the
        // assertion stays color-space agnostic (Chrome reports oklab()/oklch()).
        const readLightness = (selector) => page.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const color = window.getComputedStyle(el)[sel.includes('h3') ? 'color' : 'backgroundColor'];
            const oklabMatch = color.match(/^oklab\(\s*([\d.]+)/);
            if (oklabMatch) return parseFloat(oklabMatch[1]);
            const oklchMatch = color.match(/^oklch\(\s*([\d.]+)(%?)/);
            if (oklchMatch) {
                const raw = parseFloat(oklchMatch[1]);
                return oklchMatch[2] === '%' ? raw / 100 : raw;
            }
            const rgbMatch = color.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
            if (rgbMatch) {
                const [r, g, b] = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
                return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            }
            return null;
        }, selector);

        // Amber-50 surface (≈ 0.985 L) — the dark overlay variant sits at ≈ 0.769 L.
        await expect.poll(
            () => readLightness('[data-testid="anti-monopoly-banner"]'),
            { timeout: 10_000 }
        ).toBeGreaterThan(0.9);

        // Amber-800 typography (≈ 0.47 L) — legible dark-on-light contrast.
        await expect.poll(
            () => readLightness('[data-testid="anti-monopoly-banner"] h3'),
            { timeout: 10_000 }
        ).toBeLessThan(0.6);
    });
});
