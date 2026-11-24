import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');

/**
 * Edit Profile E2E Suite
 *
 * Verifies the `src/pages/settings/EditProfilePage.jsx` lifecycle:
 *   1. Initial form hydration from the authenticated user baseline.
 *   2. Dual media asset injection (profile banner + avatar) through the
 *      hidden file inputs inside the two <ImageUploader /> nodes.
 *   3. Full-sheet data transformations (handle, name, email, bio cap,
 *      location, website).
 *   4. Cancellation routing that aborts edits without committing mutations.
 *   5. Permanent submit + pending state + redirect + reload persistence.
 *
 * Runs once as alice (pre-authenticated storage state) to avoid redundant
 * multi-project loops and cross-user data collisions.
 */
test.describe('Profile Customization and Metadata Mutation Suite', () => {
    test.beforeEach(async ({}, testInfo) => {
        // Execute the suite only under the alice project (shared seeded DB,
        // serial execution). Bob/guest projects skip immediately.
        if (testInfo.project.name !== 'alice') {
            test.skip();
        }
    });

    // =========================================================================
    // 1. INITIAL STATE HYDRATION GUARD
    // =========================================================================
    test('hydrates form controls with the authenticated user baseline', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        await page.goto('/settings?tab=profile');
        await expect(page.getByRole('heading', { name: 'Edit Profile', level: 2 })).toBeVisible();

        // Read the persisted auth store user so assertions track the current
        // seeded baseline rather than hard-coded literals that can drift.
        const baseline = await page.evaluate(() => {
            const raw = localStorage.getItem('kollective-auth-secure-matrix');
            if (!raw) return null;
            try {
                const user = JSON.parse(raw)?.state?.user;
                if (!user) return null;
                return {
                    username: user.username || (user.handle ? user.handle.replace('@', '') : ''),
                    displayName: user.display_name || user.name || '',
                    email: user.email || '',
                    bio: user.bio || '',
                };
            } catch {
                return null;
            }
        });

        expect(baseline).not.toBeNull();

        await expect(page.locator('input[placeholder="@username"]')).toHaveValue(baseline.username);
        await expect(page.locator('input[placeholder="Enter display name"]')).toHaveValue(baseline.displayName);
        await expect(page.locator('input[type="email"]')).toHaveValue(baseline.email);
        await expect(page.locator('textarea[placeholder*="Tell us about yourself"]')).toHaveValue(baseline.bio);

        await context.close();
    });

    // =========================================================================
    // 2. MULTI-MEDIA FILE UPLOAD INJECTION (Profile Banner + Profile Picture)
    // =========================================================================
    test('injects banner and avatar media uploads and renders previews', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        await page.goto('/settings?tab=profile');
        await expect(page.getByRole('heading', { name: 'Edit Profile', level: 2 })).toBeVisible();

        // Capture unhandled page exceptions so the file handlers are proven to
        // consume the mock payloads without lifecycle crashes.
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(String(err)));

        // The banner <ImageUploader /> renders first, avatar second.
        const bannerInput = page.locator('input[type="file"]').nth(0);
        const avatarInput = page.locator('input[type="file"]').nth(1);
        const applyCrop = page.locator('button[data-testid="apply-crop-btn"]');

        // Profile Banner (aspectRatio 3)
        await bannerInput.setInputFiles(path.resolve(__dirname, '../fixtures/banner-mock.jpg'));
        await expect(applyCrop).toBeVisible({ timeout: 15_000 });
        await applyCrop.click();
        await expect(page.locator('img[alt="Header banner preview"]')).toBeVisible();

        // Profile Picture / Avatar (aspectRatio 1)
        await avatarInput.setInputFiles(path.resolve(__dirname, '../fixtures/avatar-mock.png'));
        await expect(applyCrop).toBeVisible({ timeout: 15_000 });
        await applyCrop.click();
        await expect(page.locator('img[alt="Avatar preview"]')).toBeVisible();

        expect(pageErrors).toHaveLength(0);

        await context.close();
    });

    // =========================================================================
    // 3. DATA TRANSFORMATIONS + PERMANENT SUBMIT + REDIRECT + PERSISTENCE
    // =========================================================================
    test('saves profile edits, shows pending state, redirects, and persists changes', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Bio enforces a hard 160-character cap client-side.
        const longBio = 'x'.repeat(200);
        const expectedBio = 'x'.repeat(160);

        // Mock the profile PUT so the seeded e2e user's profile is never
        // actually mutated (a real update would change alice's display name and
        // break posting.spec.js, which asserts the seeded "Alice" attribution).
        // The gate still lets us observe the pending state deterministically.
        let releaseProfilePut;
        const profilePutGate = new Promise((resolve) => {
            releaseProfilePut = resolve;
        });
        await page.route(/\/api\/v1\/profile$/, async (route) => {
            if (route.request().method() === 'PUT') {
                await profilePutGate;
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        status: 'success',
                        message: 'Profile graphics updated successfully.',
                        data: {
                            id: 'alice-e2e-id',
                            username: 'alice',
                            display_name: 'Chronicle Editor',
                            bio: expectedBio,
                            location: 'Austin, TX',
                            avatar_url: '/default-avatar.jpg',
                            cover_image_url: '/default-banner-bg.jpg',
                        },
                    }),
                });
            } else {
                await route.continue();
            }
        });

        await page.goto('/settings?tab=profile');
        await expect(page.getByRole('heading', { name: 'Edit Profile', level: 2 })).toBeVisible();

        // Data profile transformations.
        const usernameInput = page.locator('input[placeholder="@username"]');
        const displayNameInput = page.locator('input[placeholder="Enter display name"]');
        const emailInput = page.locator('input[type="email"]');
        const bioField = page.locator('textarea[placeholder*="Tell us about yourself"]');
        const locationInput = page.locator('input[placeholder="e.g. Austin, TX"]');
        const websiteInput = page.locator('input[placeholder="https://yourwebsite.com"]');

        await usernameInput.fill('@new_writer_node');
        await expect(usernameInput).toHaveValue('@new_writer_node');

        await displayNameInput.fill('Chronicle Editor');
        await expect(displayNameInput).toHaveValue('Chronicle Editor');

        await emailInput.fill('editor@chronicle-test.com');
        await expect(emailInput).toHaveValue('editor@chronicle-test.com');

        // Fill the bio (capped client-side to 160 chars).
        await bioField.fill(longBio);
        await expect(bioField).toHaveValue(expectedBio);
        await expect(page.getByText('160/160 characters')).toBeVisible();

        await locationInput.fill('Austin, TX');
        await expect(locationInput).toHaveValue('Austin, TX');

        await websiteInput.fill('https://chronicle.org');
        await expect(websiteInput).toHaveValue('https://chronicle.org');

        // Submit and assert the pending state.
        const saveBtn = page.locator('form button[type="submit"]');
        await saveBtn.click();
        await expect(saveBtn).toContainText('Saving Profile...');
        await expect(saveBtn.locator('svg.animate-spin')).toBeVisible();

        // Release the intercepted response so the mutation resolves and routes away.
        releaseProfilePut();

        await expect(page).toHaveURL(/\/settings$/);

        // Persistence: a subsequent reload rehydrates the updated attributes.
        // (The profile PUT response echoes display_name/bio/location back into
        // the session; handle/email/website are submitted but intentionally not
        // re-asserted here because the endpoint only casts a subset of fields.)
        await page.reload();
        await page.goto('/settings?tab=profile');
        await expect(page.getByRole('heading', { name: 'Edit Profile', level: 2 })).toBeVisible();

        await expect(page.locator('input[placeholder="Enter display name"]')).toHaveValue('Chronicle Editor');
        await expect(page.locator('textarea[placeholder*="Tell us about yourself"]')).toHaveValue(expectedBio);
        await expect(page.locator('input[placeholder="e.g. Austin, TX"]')).toHaveValue('Austin, TX');

        await context.close();
    });

    // =========================================================================
    // 4. CANCELLATION LAYOUT INTERCEPTIONS
    // =========================================================================
    test('cancels edits and returns to settings without dispatching profile mutations', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // Track any profile PUT so we can prove cancellation commits nothing.
        const profilePuts = [];
        page.on('request', (req) => {
            if (req.method() === 'PUT' && /\/api\/v1\/profile$/.test(req.url())) {
                profilePuts.push(req.url());
            }
        });

        await page.goto('/settings?tab=profile');
        await expect(page.getByRole('heading', { name: 'Edit Profile', level: 2 })).toBeVisible();

        // Alter a field without committing it.
        await page.locator('input[placeholder="e.g. Austin, TX"]').fill('CANCELED_LOCATION');

        // Trigger the Cancel control.
        await page.locator('form button:has-text("Cancel")').click();

        await expect(page).toHaveURL(/\/settings$/);
        expect(profilePuts).toHaveLength(0);

        await context.close();
    });
});
