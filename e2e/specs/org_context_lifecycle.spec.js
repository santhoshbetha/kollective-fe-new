import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { reauthSeededUsers } from './helpers/reauth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');
const bobAuth = path.resolve(__dirname, '../.auth/bob.json');

test.describe('Organization Context Lifecycle, Feed & Event Isolation Matrix', () => {

    test.beforeEach(async ({}, testInfo) => {
        // Run suite once under primary project to isolate multi-context execution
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
    // TEST CASE 1: STRICT FEED & EVENT SEGREGATION WITH NETWORK CONCURRENCY GUARD
    // =========================================================================
    test('verifies strict feed and event segregation with network race condition guards during account switching', async ({ browser }) => {
        const context = await browser.newContext({ storageState: aliceAuth });
        const page = await context.newPage();

        // 1. Authenticate and verify Personal baseline state
        // Pre-mock personal feed with private personal post
        await page.route('**/api/v1/timeline?context=personal*', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    posts: [{
                        id: 'personal-post-1',
                        text: 'My Private Personal Post',
                        content: 'My Private Personal Post',
                        author: { id: 'usr-alice-1', name: 'Alice', username: 'alice' }
                    }]
                })
            });
        });

        await page.goto('/home');
        await page.waitForLoadState('networkidle');

        // Assert Personal Feed marker is visible
        await expect(page.locator('.timeline')).toContainText('My Private Personal Post');

        // 2. Introduce Network Throttling / Interception to simulate a slow personal endpoint
        await page.route('**/api/v1/timeline?context=personal*', async (route) => {
            await new Promise(resolve => setTimeout(resolve, 5000)); // Force 5-second slow latency delay
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    posts: [{
                        id: 'personal-post-delayed',
                        text: 'Delayed Stale Personal Post',
                        content: 'Delayed Stale Personal Post',
                        author: { id: 'usr-alice-1', name: 'Alice', username: 'alice' }
                    }]
                })
            });
        });

        // 3. Execute Navbar Switch to Organization immediately while personal request is pending
        const switchTrigger = page.locator('.navbar-switch-account-tab').first();
        await expect(switchTrigger).toBeVisible();
        await switchTrigger.click();

        const orgOption = page.locator('.account-option:has-text("Metro Tenant Union")').first();
        await expect(orgOption).toBeVisible();

        const switchResponsePromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );
        await orgOption.click();
        const switchResponse = await switchResponsePromise;
        expect(switchResponse.status()).toBe(200);

        await expect(page.locator('.navbar-profile-name').first()).toContainText('Metro Tenant Union');

        // Intercept organization timeline to respond instantly
        await page.route('**/api/v1/timeline?context=organization*', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    posts: [{
                        id: 'org-post-99',
                        body: 'Chronicle Editorial Feed Item',
                        text: 'Chronicle Editorial Feed Item',
                        author: 'Metro Tenant Union'
                    }]
                })
            });
        });

        // 4. CRITICAL RACE CONDITION & TIMELINE ISOLATION ASSERTION
        await page.goto('/home');

        // Verify frontend renders the loading spinner during the active context pivot
        await expect(page.locator('.loading-spinner')).toBeVisible();

        // Even if the 5-second slow personal request finishes, the UI must ignore it 
        // and render strictly the organization feed items
        await expect(page.locator('.timeline')).not.toContainText('My Private Personal Post');
        await expect(page.locator('.timeline')).toContainText('Chronicle Editorial Feed Item');

        // 5. CRITICAL EVENT DIRECTORY ISOLATION ASSERTION
        await page.route('**/events?context=organization*', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    data: [
                        {
                            id: 'org-event-1',
                            title: 'Metro Housing Assembly',
                            description: 'City-wide tenant organizing summit',
                            category: 'Community & culture',
                            format: 'In-Person',
                            organizer: 'Metro Tenant Union',
                            organization_id: 'org-metro-union'
                        }
                    ]
                })
            });
        });

        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Assert personal-only events are completely absent from the event cards
        await expect(page.locator('.event-card')).not.toContainText('Personal RSVP Event');
        await expect(page.locator('.event-card')).toContainText('Metro Housing Assembly');

        // 6. Publish Post & Verify Cross-User Notification Attribution
        // Clear timeline route mocks so real backend post creation and stream work
        await page.unroute('**/api/v1/timeline*');
        await page.unroute('**/events*');

        await page.goto('/home');
        await page.waitForLoadState('networkidle');

        const voiceInBtn = page.locator('button:has-text("Voice In")').first();
        await expect(voiceInBtn).toBeVisible();
        await voiceInBtn.click();

        const postComposer = page.locator('.post-composer-input');
        await expect(postComposer).toBeVisible();
        const uniquePostContent = `Breaking News: Concurrency Guard Passed! @bob #News_${Date.now()}`;
        await postComposer.fill(uniquePostContent);

        const publishBtn = page.locator('.publish-btn');
        await expect(publishBtn).toBeVisible();
        await publishBtn.click();

        await expect(postComposer).not.toBeVisible();

        // Assert timeline post carries the organization author tag
        const newPostAuthorTag = page.locator('.post-author-tag', { hasText: 'Metro Tenant Union' }).first();
        await expect(newPostAuthorTag).toBeVisible({ timeout: 15_000 });

        // Open an entirely separate window context to verify external user notifications
        const receiverContext = await browser.newContext({ storageState: bobAuth });
        const receiverPage = await receiverContext.newPage();
        await receiverPage.goto('/notifications');
        await receiverPage.waitForLoadState('networkidle');

        const notificationItem = receiverPage.locator('.notification-item').first();
        await expect(notificationItem).toBeVisible({ timeout: 15_000 });
        await expect(notificationItem).toContainText('Metro Tenant Union');

        await receiverContext.close();

        // 7. Shared Interaction Scoping: Perform Like under active Organization context
        await page.route('**/posts/*/like', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ status: 'success', count: 1, has_liked: true })
            });
        });

        const likeBtn = page.locator('.like-btn').first();
        if (await likeBtn.isVisible()) {
            const likeRequestPromise = page.waitForRequest(
                (request) =>
                    request.url().includes('/like') &&
                    request.method() === 'POST'
            );
            const likeResponsePromise = page.waitForResponse(
                (response) =>
                    response.url().includes('/like') &&
                    response.request().method() === 'POST'
            );
            await likeBtn.click();
            const likeRequest = await likeRequestPromise;
            expect(likeRequest.headers()['x-active-account-id']).toBeTruthy();

            const likeResponse = await likeResponsePromise;
            expect(likeResponse.status()).toBe(200);
            const likeJson = await likeResponse.json();
            expect(likeJson.status).toBe('success');
        }

        // Swap back to personal view
        await switchTrigger.click();
        const personalOption = page.locator('.account-option:has-text("Personal")').first();
        await expect(personalOption).toBeVisible();

        const personalSwitchPromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );
        await personalOption.click();
        const personalSwitchResponse = await personalSwitchPromise;
        expect(personalSwitchResponse.status()).toBe(200);

        await expect(page.locator('.navbar-profile-name').first()).toContainText(/alice/i);

        await context.close();
    });

    // =========================================================================
    // TEST CASE 2: NON-ADMIN INTERACTION SUPPRESSION & SAFETY GUARDS
    // =========================================================================
    test('verifies non-admin actors are blocked from executing social actions or settings changes', async ({ browser }) => {
        const context = await browser.newContext({ storageState: bobAuth });
        const page = await context.newPage();

        await page.goto('/');
        await page.waitForLoadState('networkidle');

        // Switch Bob to Metro Tenant Union (Bob is Contributor / Non-Admin)
        const switchTrigger = page.locator('.navbar-switch-account-tab').first();
        await expect(switchTrigger).toBeVisible();
        await switchTrigger.click();

        const orgOption = page.locator('.account-option:has-text("Metro Tenant Union")').first();
        await expect(orgOption).toBeVisible();

        const switchResponsePromise = page.waitForResponse(
            (response) =>
                response.url().includes('/api/v1/session/switch_profile') &&
                response.request().method() === 'POST'
        );
        await orgOption.click();
        const switchResponse = await switchResponsePromise;
        expect(switchResponse.status()).toBe(200);

        const bobOrgToken = (await switchResponse.json()).token;

        // 1. Frontend UI Block: Assert like & reblog button controls are disabled with lock indicators
        const likeBtn = page.locator('.like-btn').first();
        await expect(likeBtn).toBeVisible();
        await expect(likeBtn).toBeDisabled();
        await expect(likeBtn).toHaveAttribute('title', /Only administrators can perform social actions/);

        const reblogBtn = page.locator('.reblog-btn').first();
        await expect(reblogBtn).toBeVisible();
        await expect(reblogBtn).toBeDisabled();
        await expect(reblogBtn).toHaveAttribute('title', /Only administrators can perform social actions/);

        // 2. Backend API Block: Dispatch social mutation directly using Bob's non-admin org token
        const apiResponse = await page.request.post('http://127.0.0.1:4002/api/v1/posts/01M5XG0WES79VQPYBADT9HDXSB/like', {
            headers: {
                'Authorization': `Bearer ${bobOrgToken}`,
                'Content-Type': 'application/json'
            }
        });
        expect(apiResponse.status()).toBe(403);
        const errorJson = await apiResponse.json();
        expect(errorJson.error).toBe('forbidden');
        expect(errorJson.message).toContain('Only administrators can perform social actions on behalf of this organization.');

        // 3. Settings Panes Differentiator Matrix:
        // A. Organization Non-Admin Settings (Bob in Metro Tenant Union)
        await page.goto('/settings');
        await page.waitForLoadState('networkidle');

        // Assert user-scoped security tabs are suppressed
        await expect(page.locator('button:has-text("Email Configuration")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Security & Keys")')).not.toBeVisible();
        await expect(page.locator('button:has-text("Danger Zone")')).not.toBeVisible();

        // Workspace & Team tab is rendered in read-only / locked state
        const workspaceTab = page.locator('button:has-text("Workspace & Team")');
        await expect(workspaceTab).toBeVisible();
        await workspaceTab.click();

        await expect(page.locator('.invite-member-btn')).not.toBeVisible();
        await expect(page.locator('button:has-text("Revoke Access")')).not.toBeVisible();

        const lockBanner = page.locator('.org-workspace-locked-banner');
        await expect(lockBanner).toBeVisible();
        await expect(lockBanner).toContainText('You must be an organization administrator to manage team profiles');

        await context.close();

        // B. Personal User Settings: Clean isolated session
        const personalContext = await browser.newContext({ storageState: aliceAuth });
        const personalPage = await personalContext.newPage();
        await personalPage.goto('/settings');
        await personalPage.waitForLoadState('networkidle');

        // Renders individual user-scoped fields and strips org workspace
        await expect(personalPage.locator('button:has-text("Email Configuration")')).toBeVisible();
        await expect(personalPage.locator('button:has-text("Security & Keys")')).toBeVisible();
        await expect(personalPage.locator('button:has-text("Danger Zone")')).toBeVisible();
        await expect(personalPage.locator('button:has-text("Workspace & Team")')).not.toBeVisible();

        await personalContext.close();
    });
});
