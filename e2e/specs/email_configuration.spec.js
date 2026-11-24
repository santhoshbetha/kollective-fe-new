import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');

/**
 * Email Configuration E2E Suite
 *
 * Verifies the `EmailSettingsForm` component inside
 * `src/features/settings/SettingsSubForms.jsx`:
 *   1. Initial hydration of the "New Email Address" field from the session.
 *   2. Successful mutation loop (loading state → success banner + icon +
 *      password flush).
 *   3. Error interception (failure banner + warning icon + fallback text).
 *
 * The email-change endpoint is MOCKED (POST /api/v1/settings/change_email)
 * so we never actually mutate the seeded e2e user's email — doing so would
 * break `auth.setup.js` login on subsequent runs.
 *
 * Runs once as alice (pre-authenticated storage state).
 */
test.describe('Email Configuration and Security Boundary Suite', () => {
    test.beforeEach(async ({}, testInfo) => {
        if (testInfo.project.name !== 'alice') {
            test.skip();
        }
    });

    // =========================================================================
    // 1. HYDRATION + SUCCESS MUTATION LOOP
    // =========================================================================
    test('verifies initial state hydration, fields update processing, and success banners', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Gate the mocked response so the in-flight "Processing..." state is
        // observable deterministically.
        let releaseEmailChange;
        const emailChangeGate = new Promise((resolve) => {
            releaseEmailChange = resolve;
        });
        await page.route(/\/api\/v1\/settings\/change_email$/, async (route) => {
            if (route.request().method() === 'POST') {
                await emailChangeGate;
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        message: 'Email address updated successfully.',
                        data: { user: { email: 'new_coordinate@domain.com' } },
                    }),
                });
            } else {
                await route.continue();
            }
        });

        await page.goto('/settings?tab=email');
        await expect(page.getByRole('heading', { name: 'Email Configuration', level: 2 })).toBeVisible();

        // Hydration guard: read the persisted session email and assert the
        // "New Email Address" input is pre-filled with it.
        const baseline = await page.evaluate(() => {
            const raw = localStorage.getItem('kollective-auth-secure-matrix');
            if (!raw) return null;
            try {
                const user = JSON.parse(raw)?.state?.user;
                return user ? { email: user.email || '' } : null;
            } catch {
                return null;
            }
        });
        expect(baseline).not.toBeNull();

        const emailInput = page.locator('input[type="email"]');
        const passwordInput = page.locator('input[type="password"]');
        await expect(emailInput).toHaveValue(baseline.email);

        // Transform the form values.
        await emailInput.clear();
        await emailInput.fill('new_coordinate@domain.com');
        await passwordInput.fill('password123');

        const commitBtn = page.locator('form button[type="submit"]');
        await commitBtn.click();

        // Assert the transient loading label.
        await expect(commitBtn).toContainText('Processing...');

        // Release the mocked response so the mutation resolves.
        releaseEmailChange();

        // Success banner + CheckCircle2 icon + exact schema message.
        const successBanner = page.locator('.bg-emerald-500\\/10');
        await expect(successBanner).toBeVisible();
        await expect(successBanner).toContainText('Email address updated successfully.');
        // lucide-react v1.x renders CheckCircle2 with class `lucide-circle-check`.
        await expect(successBanner.locator('svg.lucide-circle-check')).toBeVisible();

        // Authorization password field is flushed to a blank string.
        await expect(passwordInput).toHaveValue('');

        await context.close();
    });

    // =========================================================================
    // 2. BOUNDARY EXCEPTION INTERCEPTIONS (NEGATIVE PATH)
    // =========================================================================
    test('intercepts wrong credentials and renders error boundary alert blocks', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Simulate a backend authentication failure. The error body mirrors the
        // component's canonical failure boundary text.
        await page.route(/\/api\/v1\/settings\/change_email$/, async (route) => {
            if (route.request().method() === 'POST') {
                await route.fulfill({
                    status: 422,
                    contentType: 'application/json',
                    body: JSON.stringify({ error: 'Failed to update email address.' }),
                });
            } else {
                await route.continue();
            }
        });

        await page.goto('/settings?tab=email');
        await expect(page.getByRole('heading', { name: 'Email Configuration', level: 2 })).toBeVisible();

        // Enter an invalid credential matrix.
        await page.locator('input[type="email"]').fill('another_test@domain.com');
        await page.locator('input[type="password"]').fill('WRONG_PASSWORD_KEY');

        await page.locator('form button[type="submit"]').click();

        // Error banner + AlertCircle icon + exact fallback error text.
        const errorBanner = page.locator('.bg-rose-500\\/10');
        await expect(errorBanner).toBeVisible();
        await expect(errorBanner).toContainText('Failed to update email address.');
        // lucide-react v1.x renders AlertCircle with class `lucide-circle-alert`.
        await expect(errorBanner.locator('svg.lucide-circle-alert')).toBeVisible();

        await context.close();
    });
});
