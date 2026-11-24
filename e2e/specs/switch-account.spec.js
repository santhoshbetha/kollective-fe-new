import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { reauthSeededUsers } from './helpers/reauth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 🔄 Switch Account Integration Suite (Personal Profile ↔ Organization Profile)
 *
 * Verifies the database-backed session token rotation workflow:
 * 1. Log into a test user's personal profile and assert the layout reflects their personal account details.
 * 2. Select an organization from the custom Navbar "Switch Account" component.
 * 3. Assert frontend dispatches correct payload to backend and intercepts newly rotated token smoothly.
 * 4. Verify frontend interface completely shifts context to reflect the organization's layout, profile name, and metrics.
 * 5. Trigger full browser page reload (page.reload()) and assert application reads updated storage token,
 *    keeping the user securely pinned inside the Organization layout.
 * 6. Switch back to Personal profile and verify reverse rotation and persistence.
 */
test.use({ storageState: path.resolve(__dirname, '../.auth/alice.json') });

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe('Switch Account Lifecycle (Personal Profile ↔ Organization Profile)', () => {
    test.afterAll(async ({ browser }, testInfo) => {
        if (testInfo.project.name === 'alice') {
            await reauthSeededUsers(browser);
        }
    });

    test('switches context from personal to organization with token rotation and persists across reload', async ({ page }) => {
        // 1. Visit root / home page as Alice
        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Assert Personal layout is active initially
        const ownHandle = page.locator('[data-testid="own-handle"]').first();
        await expect(ownHandle).toBeVisible();
        await expect(ownHandle).toContainText('@alice');

        // Locate the Account Switcher trigger in the header
        const switcherTrigger = page.locator('header button[title*="Current Account:"]').first();
        await expect(switcherTrigger).toBeVisible();
        await expect(switcherTrigger.getByText('Personal')).toBeVisible();

        // Capture initial auth token from localStorage
        const initialToken = await page.evaluate(() => localStorage.getItem('auth_token'));
        expect(initialToken).toBeTruthy();

        // 2. Open Account Switcher dropdown
        await switcherTrigger.click();
        await expect(page.getByText('Switch Account', { exact: true })).toBeVisible();
        await expect(page.getByText('Your Organizations')).toBeVisible();

        // Assert Metro Tenant Union is listed under user's organizations
        const orgButton = page.getByRole('button', { name: /metro tenant union/i }).first();
        await expect(orgButton).toBeVisible();

        // 3. Intercept POST /api/v1/session/switch_profile and click organization
        const switchResponsePromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );

        await orgButton.click();

        const switchResponse = await switchResponsePromise;
        expect(switchResponse.status()).toBe(200);

        const responseJson = await switchResponse.json();
        expect(responseJson.token).toBeTruthy();
        expect(responseJson.token).not.toBe(initialToken);
        expect(responseJson.active_account.type).toBe('organization');
        expect(responseJson.active_account.name).toMatch(/Metro Tenant Union/i);

        // 4. Verify frontend interface completely shifts context to reflect Organization
        // The trigger pill now displays 'Org' badge and 'Metro Tenant Union'
        await expect(switcherTrigger.getByText('Org')).toBeVisible();
        await expect(switcherTrigger).toContainText('Metro Tenant Union');

        // The user card in the sidebar reflects the organization handle
        await expect(ownHandle).toContainText('@metro_tenants');

        // Verify rotated token was written to localStorage
        const rotatedToken = await page.evaluate(() => localStorage.getItem('auth_token'));
        expect(rotatedToken).toBe(responseJson.token);

        // 5. Trigger full browser page reload and verify state survives refresh
        await page.reload();
        await page.waitForLoadState('networkidle');

        // Verify the user remains pinned to Organization profile
        await expect(page.locator('[data-testid="own-handle"]').first()).toContainText('@metro_tenants');
        const reloadedSwitcher = page.locator('header button[title*="Current Account:"]').first();
        await expect(reloadedSwitcher.getByText('Org')).toBeVisible();
        await expect(reloadedSwitcher).toContainText('Metro Tenant Union');

        const tokenAfterReload = await page.evaluate(() => localStorage.getItem('auth_token'));
        expect(tokenAfterReload).toBe(responseJson.token);

        // 6. Switch back to Personal Profile
        await reloadedSwitcher.click();
        await expect(page.getByText('Switch Account', { exact: true })).toBeVisible();

        const personalResponsePromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );

        const personalRow = page.getByRole('button', { name: /personal account|alice/i }).first();
        await personalRow.click();

        const personalResponse = await personalResponsePromise;
        expect(personalResponse.status()).toBe(200);

        const personalJson = await personalResponse.json();
        expect(personalJson.token).toBeTruthy();
        expect(personalJson.token).not.toBe(rotatedToken);
        expect(personalJson.active_account.type).toBe('personal');

        // Verify UI reverts to Personal layout
        await expect(reloadedSwitcher.getByText('Personal')).toBeVisible();
        await expect(page.locator('[data-testid="own-handle"]').first()).toContainText('@alice');

        // Reload once more and verify user remains pinned to Personal profile
        await page.reload();
        await page.waitForLoadState('networkidle');

        await expect(page.locator('[data-testid="own-handle"]').first()).toContainText('@alice');
        await expect(page.locator('header button[title*="Current Account:"]').first().getByText('Personal')).toBeVisible();
    });
});
