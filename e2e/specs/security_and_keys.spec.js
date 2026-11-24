import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');

/**
 * Security & Keys E2E Suite
 *
 * Verifies `PasswordSettingsForm` and `ChatKeySettingsSection` inside
 * `src/features/settings/SettingsSubForms.jsx`:
 *   1. Password mismatch guard (client-side, no network).
 *   2. Successful password mutation + field flush (mocked backend).
 *   3. Unconfigured chat-key state → local RSA keypair generation → PIN dialog.
 *   4. Active & Synced state when a local key + cloud backup both exist.
 *
 * The change_password endpoint is MOCKED so we never actually rotate the
 * seeded e2e user's password (which would break `auth.setup.js` login on
 * subsequent runs). The recover_key query is mocked per-scenario.
 *
 * Runs once as alice (pre-authenticated storage state).
 */
test.describe('Security Panel and Cryptographic Chat Keys Integration Matrix', () => {
    test.beforeEach(async ({}, testInfo) => {
        if (testInfo.project.name !== 'alice') {
            test.skip();
        }
    });

    // =========================================================================
    // 1. PASSWORD MISMATCH GUARD (client-side, no request dispatched)
    // =========================================================================
    test('intercepts mismatched key updates and renders immediate client warnings', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        await page.goto('/settings?tab=password');
        await expect(page.getByRole('heading', { name: 'Security & Keys', level: 2 })).toBeVisible();

        // Password inputs render in order: Old, New, Confirm.
        await page.locator('input[type="password"]').nth(0).fill('password123');
        await page.locator('input[type="password"]').nth(1).fill('secret_new_key_123');
        await page.locator('input[type="password"]').nth(2).fill('mismatched_key_abc');

        await page.locator('button:has-text("Commit Key Refresh")').click();

        const errorBanner = page.locator('.bg-rose-500\\/10');
        await expect(errorBanner).toBeVisible();
        await expect(errorBanner).toContainText('Key signature matrices mismatch. Confirm target passwords match.');
        // AlertCircle renders class `lucide-circle-alert` (lucide-react v1.x).
        await expect(errorBanner.locator('svg.lucide-circle-alert')).toBeVisible();

        await context.close();
    });

    // =========================================================================
    // 2. PASSWORD MUTATION SUCCESS + FIELD FLUSH (mocked backend)
    // =========================================================================
    test('executes successful backend password mutations and flushes fields', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Mock the real mutation endpoint (useUpdatePasswordMutation).
        await page.route(/\/api\/v1\/settings\/change_password$/, async (route) => {
            if (route.request().method() === 'POST') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ message: 'Password updated successfully.' }),
                });
            } else {
                await route.continue();
            }
        });

        await page.goto('/settings?tab=password');
        await expect(page.getByRole('heading', { name: 'Security & Keys', level: 2 })).toBeVisible();

        const oldInput = page.locator('input[type="password"]').nth(0);
        const newInput = page.locator('input[type="password"]').nth(1);
        const confirmInput = page.locator('input[type="password"]').nth(2);

        await oldInput.fill('password123');
        await newInput.fill('secret_new_key_123');
        await confirmInput.fill('secret_new_key_123');

        await page.locator('button:has-text("Commit Key Refresh")').click();

        const successBanner = page.locator('.bg-emerald-500\\/10');
        await expect(successBanner).toBeVisible();
        await expect(successBanner).toContainText('Cryptographic signature key refreshed cleanly across all device nodes.');
        // CheckCircle2 renders class `lucide-circle-check` (lucide-react v1.x).
        await expect(successBanner.locator('svg.lucide-circle-check')).toBeVisible();

        // All three password fields are flushed to blank on resolution.
        await expect(oldInput).toHaveValue('');
        await expect(newInput).toHaveValue('');
        await expect(confirmInput).toHaveValue('');

        await context.close();
    });

    // =========================================================================
    // 3. UNCONFIGURED STATE + LOCAL RSA KEYPAIR GENERATION + PIN DIALOG
    // =========================================================================
    test('handles unconfigured status and mounts RSA keypair setup dialog', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Simulate a clean client: no local key, and no cloud backup (404).
        await page.addInitScript(() => localStorage.removeItem('active_session_private_key'));
        await page.route(/\/api\/v1\/auth\/recover_key$/, async (route) => {
            if (route.request().method() === 'GET') {
                await route.fulfill({
                    status: 404,
                    contentType: 'application/json',
                    body: JSON.stringify({ error: 'No secure encrypted identity backups found' }),
                });
            } else {
                await route.continue();
            }
        });

        await page.goto('/settings?tab=password');
        await expect(page.getByRole('heading', { name: 'Security & Keys', level: 2 })).toBeVisible();

        // Neutral unconfigured badge.
        await expect(page.getByText('Not Configured')).toBeVisible();

        const setupBtn = page.locator('button:has-text("Set Up Chat Keys & Sync PIN")');

        // Capture the transient "Generating Keys..." typography while the async
        // RSA-OAEP keypair computation runs, then assert the PIN dialog mounts.
        await Promise.all([
            setupBtn.click(),
            expect(page.locator('button:has-text("Generating Keys...")')).toBeVisible(),
        ]);

        await expect(page.getByRole('heading', { name: 'Secure Chat History' })).toBeVisible();

        await context.close();
    });

    // =========================================================================
    // 4. ACTIVE & SYNCED STATE (local key + cloud backup both present)
    // =========================================================================
    test('verifies active and synchronized status when local keys and cloud backup match', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Inject a local private key and a matching cloud backup payload.
        await page.addInitScript(() => localStorage.setItem('active_session_private_key', 'mock_key_b64'));
        await page.route(/\/api\/v1\/auth\/recover_key$/, async (route) => {
            if (route.request().method() === 'GET') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        data: {
                            has_key: true,
                            has_backup: true,
                            encrypted_private_key_backup: 'mock_backup',
                        },
                    }),
                });
            } else {
                await route.continue();
            }
        });

        await page.goto('/settings?tab=password');
        await expect(page.getByRole('heading', { name: 'Security & Keys', level: 2 })).toBeVisible();

        // Green "Active & Synced" badge with ShieldCheck icon + layout copy.
        const activeBadge = page.locator('.bg-emerald-500\\/10', { hasText: 'Active & Synced' });
        await expect(activeBadge).toBeVisible();
        await expect(activeBadge.locator('svg.lucide-shield-check')).toBeVisible();
        await expect(page.getByText('Your RSA encryption keypair is active in this browser')).toBeVisible();

        await context.close();
    });
});
