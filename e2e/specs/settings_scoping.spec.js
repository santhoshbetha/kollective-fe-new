import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { reauthSeededUsers } from './helpers/reauth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');
const bobAuth = path.resolve(__dirname, '../.auth/bob.json');

test.describe('Settings Scoping & Role Isolation E2E Matrix', () => {

    test.beforeEach(async ({}, testInfo) => {
        // Run suite once under primary project to avoid redundant multi-project loops
        if (testInfo.project.name !== 'alice') {
            test.skip();
        }
    });

    test.afterAll(async ({ browser }, testInfo) => {
        if (testInfo.project.name === 'alice') {
            await reauthSeededUsers(browser);
        }
    });

    // =========================================================================
    // TEST CASE 1: PERSONAL PROFILE INITIAL LAYOUT
    // =========================================================================
    test('Personal Account context renders user-scoped tabs and hides org workspace', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        await page.goto('/settings');
        await page.waitForLoadState('networkidle');

        // Assert: Individual user-scoped security settings MUST exist
        await expect(page.locator('button:has-text("Edit Profile")')).toBeVisible();
        await expect(page.locator('button:has-text("Organization Invitations")')).toBeVisible();
        await expect(page.locator('button:has-text("Email Configuration")')).toBeVisible();
        await expect(page.locator('button:has-text("Security & Keys")')).toBeVisible();
        await expect(page.locator('button:has-text("Danger Zone")')).toBeVisible();

        // Assert: Org Workspace control tab MUST be absent from the menu
        await expect(page.locator('button:has-text("Workspace & Team")')).not.toBeVisible();

        await context.close();
    });

    // =========================================================================
    // TEST CASE 2: ORGANIZATION ADMIN PROFILE CONTEXT
    // =========================================================================
    test('Organization ADMIN session mutates menu tabs, exposes workspace modifiers, and redirects illegal tabs', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Locate account switcher trigger
        const switcherTrigger = page.locator('header button[title*="Current Account:"]').first();
        await expect(switcherTrigger).toBeVisible();
        await switcherTrigger.click();

        const orgButton = page.getByRole('button', { name: /metro tenant union/i }).first();
        await expect(orgButton).toBeVisible();

        const switchResponsePromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );
        await orgButton.click();
        const switchResponse = await switchResponsePromise;
        expect(switchResponse.status()).toBe(200);

        // Move to Settings page
        await page.goto('/settings');
        await page.waitForLoadState('networkidle');

        // Assert: User-scoped security tabs MUST be stripped out
        await expect(page.locator('button:has-text("Email Configuration")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Security & Keys")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Danger Zone")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Organization Invitations")')).not.toBeVisible();

        // Assert: Organization-scoped tabs are present
        await expect(page.locator('button:has-text("Edit Organization Profile")')).toBeVisible();
        const workspaceTab = page.locator('button:has-text("Workspace & Team")');
        await expect(workspaceTab).toBeVisible();
        await workspaceTab.click();

        // Assert: SettingsDashboard renders interactive tools for an Admin
        await expect(page.locator('.team-roster-table')).toBeVisible();
        await expect(page.locator('.invite-member-btn')).toBeVisible();
        await expect(page.locator('.role-assignment-dropdown')).toBeVisible();

        // Assert: Locked warning banner is NOT shown for admin
        await expect(page.locator('.org-workspace-locked-banner')).not.toBeVisible();

        // Persistence check across reload
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('button:has-text("Workspace & Team")')).toBeVisible();
        await expect(page.locator('button:has-text("Security & Keys")')).not.toBeVisible();

        // Fallback redirect loop: navigating to illegal user-scoped tab resets to index
        await page.goto('/settings?tab=password');
        await page.waitForLoadState('networkidle');
        await expect(page).toHaveURL(/tab=index|\/settings$/);
        await expect(page.locator('button:has-text("Security & Keys")')).not.toBeVisible();

        await context.close();
    });

    // =========================================================================
    // TEST CASE 3: ORGANIZATION NON-ADMIN PROFILE CONTEXT
    // =========================================================================
    test('Organization NON-ADMIN session suppresses roster modifiers and displays security warning', async ({ browser }) => {
        const context = await browser.newContext({ storageState: bobAuth });
        const page = await context.newPage();

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Open Account Switcher and switch to Metro Tenant Union (where Bob is Contributor / Non-Admin)
        const switcherTrigger = page.locator('header button[title*="Current Account:"]').first();
        await expect(switcherTrigger).toBeVisible();
        await switcherTrigger.click();

        const orgButton = page.getByRole('button', { name: /metro tenant union/i }).first();
        await expect(orgButton).toBeVisible();

        const switchResponsePromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );
        await orgButton.click();
        const switchResponse = await switchResponsePromise;
        expect(switchResponse.status()).toBe(200);

        // Move to Settings page
        await page.goto('/settings');
        await page.waitForLoadState('networkidle');

        // Assert: User-scoped security tabs remain hidden for org accounts
        await expect(page.locator('button:has-text("Email Configuration")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Security & Keys")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Danger Zone")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Organization Invitations")')).not.toBeVisible();

        // Assert: Workspace & Team tab is visible
        const workspaceTab = page.locator('button:has-text("Workspace & Team")');
        await expect(workspaceTab).toBeVisible();
        await workspaceTab.click();

        // Assert: Interactive management modifiers are suppressed for Non-Admin
        await expect(page.locator('.invite-member-btn')).not.toBeVisible();
        await expect(page.locator('button:has-text("Revoke Access")')).not.toBeVisible();

        // Assert: Explicit inline locked warning banner renders in canvas area
        const warningBanner = page.locator('.org-workspace-locked-banner');
        await expect(warningBanner).toBeVisible();
        await expect(warningBanner).toContainText(
            'You must be an organization administrator to manage team profiles or settings details.'
        );

        // Fallback redirect loop for Non-Admin as well
        await page.goto('/settings?tab=email');
        await page.waitForLoadState('networkidle');
        await expect(page).toHaveURL(/tab=index|\/settings$/);
        await expect(page.locator('button:has-text("Email Configuration")')).not.toBeVisible();

        await context.close();
    });
});
