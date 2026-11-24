import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import { AUTH_DIR, buildStorageStateFromTemplate } from './helpers/storageState.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BASE_URL = 'http://127.0.0.1:5173';
const API_ORIGIN = process.env.VITE_API_ORIGIN || 'http://localhost:4002';
const ALICE_STATE_FILE = path.resolve(AUTH_DIR, 'alice.json');
const BOB_STATE_FILE = path.resolve(AUTH_DIR, 'bob.json');

/**
 * Geofenced Discussion Streams & Proposer Communication Matrix
 *
 * Verifies, against the real Phoenix backend:
 *  1. an in-state resident (alice, TX) can read and post inside a Texas
 *     proposal's discussion thread,
 *  2. an out-of-state resident (freshly registered NY account) gets a locked
 *     panel instead of the composer/thread — and the API also answers 403,
 *  3. the "Contact Proposer" CTA deep-links into /messages?user=<handle>.
 *
 * No route mocking: the geofence is exercised end-to-end on both layers.
 */

const getLocalStorageValue = (storageState, key) => {
    for (const origin of storageState.origins || []) {
        for (const item of origin.localStorage || []) {
            if (item.name === key) return item.value;
        }
    }
    return null;
};

test.use({
    storageState: ALICE_STATE_FILE,
    geolocation: { latitude: 30.2672, longitude: -97.7431 },
    permissions: ['geolocation'],
    viewport: { width: 1280, height: 2400 },
});

test.beforeEach(async ({}, testInfo) => {
    // Shared seeded DB — run once under the alice project only.
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe.serial('Geofenced Discussion Streams and Proposer Communication Matrix', () => {
    test('in-state resident can discuss, out-of-state resident is locked, contact CTA deep-links', async ({ browser, request }) => {
        // ───────────────────────────────────────────────────────────────────
        // 0. CREATE A TEXAS PROPOSAL OWNED BY BOB (so "Contact Proposer"
        //    targets a genuine other user and the composer is not self-chat)
        // ───────────────────────────────────────────────────────────────────
        const aliceStorage = buildStorageStateFromTemplate(ALICE_STATE_FILE);
        const aliceToken = getLocalStorageValue(aliceStorage, 'auth_token');
        expect(aliceToken).toBeTruthy();

        const bobToken = getLocalStorageValue(buildStorageStateFromTemplate(BOB_STATE_FILE), 'auth_token');
        expect(bobToken).toBeTruthy();

        const stamp = Date.now();
        const createResponse = await request.post(`${API_ORIGIN}/api/v1/business_proposals`, {
            headers: { Authorization: `Bearer ${bobToken}` },
            data: {
                proposal: {
                    title: `Austin Tool Share Hub ${stamp}`,
                    description: 'A member-owned lending library for tools and shared workshop space.',
                    category: 'Technology',
                    location: 'Austin, TX',
                    address: '123 Congress Ave',
                    city: 'Austin',
                    state: 'TX',
                    fundingGoal: 25000,
                    latitude: 30.2672,
                    longitude: -97.7431,
                },
            },
        });
        expect(createResponse.ok()).toBeTruthy();

        const createdProposal = (await createResponse.json())?.data;
        expect(createdProposal?.id, 'expected the proposal node to be created').toBeTruthy();
        expect(String(createdProposal.state || '').toUpperCase()).toBe('TX');

        const proposalId = createdProposal.id;
        const proposalPath = `/proposals/${proposalId}`;

        // ───────────────────────────────────────────────────────────────────
        // 1. CONTEXT A — IN-STATE RESIDENT (ALICE, TX)
        // ───────────────────────────────────────────────────────────────────
        const txContext = await browser.newContext({
            baseURL: BASE_URL,
            storageState: ALICE_STATE_FILE,
            geolocation: { latitude: 30.2672, longitude: -97.7431 },
            permissions: ['geolocation'],
            viewport: { width: 1280, height: 2400 },
        });
        const txPage = await txContext.newPage();

        // Record every client-side navigation so the "Contact" deep link can be
        // asserted before MessagesPage strips the query param.
        await txPage.addInitScript(() => {
            window.__navLog = [];
            const { pushState, replaceState } = history;
            history.pushState = function patched(...args) {
                window.__navLog.push(String(args[2] ?? ''));
                return pushState.apply(this, args);
            };
            history.replaceState = function patched(...args) {
                window.__navLog.push(String(args[2] ?? ''));
                return replaceState.apply(this, args);
            };
        });

        await txPage.goto(proposalPath);

        // The discussion panel is fully mounted for the Texan resident.
        await expect(txPage.getByTestId('proposal-discussion')).toBeVisible({ timeout: 30_000 });
        await expect(txPage.getByTestId('proposal-comment-input')).toBeVisible();
        await expect(txPage.getByTestId('discussion-locked-banner')).toHaveCount(0);

        // Post a genuine comment through the UI and watch it round-trip.
        const marker = `E2E localized coordination note ${Date.now()}`;
        await txPage.getByTestId('proposal-comment-input').fill(marker);
        await txPage.getByTestId('proposal-comment-submit').click();

        await expect(txPage.getByTestId('proposal-comment-thread')).toContainText(marker, {
            timeout: 25_000,
        });

        // Contact Proposer must deep-link into the private message module.
        await txPage.getByTestId('contact-proposer-btn').click();
        await expect(txPage).toHaveURL(/\/messages/, { timeout: 20_000 });

        const navLog = await txPage.evaluate(() => window.__navLog || []);
        expect(navLog.some((url) => url.startsWith('/messages?user=bob'))).toBeTruthy();

        // ───────────────────────────────────────────────────────────────────
        // 2. CONTEXT B — OUT-OF-STATE RESIDENT (FRESH NY ACCOUNT)
        // ───────────────────────────────────────────────────────────────────
        const nyEmail = `ny-resident-${stamp}@kollective-e2e.test`;
        const nyUsername = `ny_${stamp}`.slice(0, 20);
        const nyPassword = 'Password123!';

        const registerResponse = await request.post(`${API_ORIGIN}/api/users/register`, {
            data: {
                user: {
                    email: nyEmail,
                    username: nyUsername,
                    password: nyPassword,
                    display_name: 'NY Resident',
                    country: 'US',
                },
            },
        });
        expect(registerResponse.ok()).toBeTruthy();

        const registerJson = await registerResponse.json();
        const registrationToken = registerJson.token || registerJson.data?.token;
        expect(registrationToken).toBeTruthy();

        // Relocate the fresh account to New York (verified state data).
        const relocateResponse = await request.patch(
            `${API_ORIGIN}/api/v1/me/political-location`,
            {
                headers: { Authorization: `Bearer ${registrationToken}` },
                data: { state: 'NY', country: 'US' },
            }
        );
        expect(relocateResponse.ok()).toBeTruthy();

        // Log back in so the session payload carries `state: "NY"`.
        const loginResponse = await request.post(`${API_ORIGIN}/api/users/login`, {
            data: { email: nyEmail, password: nyPassword },
        });
        expect(loginResponse.ok()).toBeTruthy();

        const loginJson = await loginResponse.json();
        const nyToken = loginJson.token || loginJson.data?.token;
        const nyUser = loginJson.user || loginJson.data?.user;
        expect(nyToken).toBeTruthy();
        expect(String(nyUser?.state || '').toUpperCase()).toBe('NY');

        const nyStorageState = buildStorageStateFromTemplate(ALICE_STATE_FILE, {
            token: nyToken,
            user: nyUser,
        });

        const nyContext = await browser.newContext({
            baseURL: BASE_URL,
            storageState: nyStorageState,
            geolocation: { latitude: 40.7128, longitude: -74.006 },
            permissions: ['geolocation'],
            viewport: { width: 1280, height: 2400 },
        });
        const nyPage = await nyContext.newPage();

        await nyPage.goto(proposalPath);

        // The discussion layout is replaced by the hard privacy notice.
        const lockedBanner = nyPage.getByTestId('discussion-locked-banner');
        await expect(lockedBanner).toBeVisible({ timeout: 30_000 });
        await expect(lockedBanner).toContainText(
            'Discussion locked. This workspace conversation channel is restricted to verified residents of this state.'
        );

        await expect(nyPage.getByTestId('proposal-comment-input')).toHaveCount(0);
        await expect(nyPage.getByTestId('proposal-comment-thread')).toHaveCount(0);
        await expect(nyPage.getByText(marker)).toHaveCount(0);

        // ───────────────────────────────────────────────────────────────────
        // 3. BACKEND ENFORCEMENT — THE API ALSO REFUSES OUT-OF-STATE WRITES
        // ───────────────────────────────────────────────────────────────────
        const deniedWrite = await request.post(
            `${API_ORIGIN}/api/v1/proposals_comments/${proposalId}/comment`,
            {
                headers: { Authorization: `Bearer ${nyToken}`, 'Content-Type': 'application/json' },
                data: { content: 'Cross-state intrusion attempt' },
            }
        );
        expect(deniedWrite.status()).toBe(403);

        const deniedRead = await request.get(
            `${API_ORIGIN}/api/v1/proposal_comments?proposal_id=${proposalId}`,
            { headers: { Authorization: `Bearer ${nyToken}` } }
        );
        expect(deniedRead.status()).toBe(403);

        // A TX resident may read the same stream (proves the boundary is state-based).
        const allowedRead = await request.get(
            `${API_ORIGIN}/api/v1/proposal_comments?proposal_id=${proposalId}`,
            { headers: { Authorization: `Bearer ${aliceToken}` } }
        );
        expect(allowedRead.status()).toBe(200);

        await txContext.close();
        await nyContext.close();
    });

    test('event discussion is gated by the event state for out-of-state residents', async ({ browser, request }) => {
        const aliceStorage = buildStorageStateFromTemplate(ALICE_STATE_FILE);
        const aliceToken = getLocalStorageValue(aliceStorage, 'auth_token');

        const eventsResponse = await request.get(`${API_ORIGIN}/api/v1/events`, {
            headers: { Authorization: `Bearer ${aliceToken}` },
        });
        expect(eventsResponse.ok()).toBeTruthy();

        const eventsJson = await eventsResponse.json();
        const events = Array.isArray(eventsJson.data) ? eventsJson.data : (eventsJson.data?.events || []);
        const texasEvent = events.find((e) => String(e.state || e.origin_state || '').toUpperCase() === 'TX');
        expect(texasEvent, 'expected at least one seeded Texas event').toBeTruthy();

        // Fresh NY resident (same construction path as the proposal test).
        const stamp = Date.now();
        const nyEmail = `ny-event-${stamp}@kollective-e2e.test`;
        const nyUsername = `nye_${stamp}`.slice(0, 20);
        const nyPassword = 'Password123!';

        const registerResponse = await request.post(`${API_ORIGIN}/api/users/register`, {
            data: {
                user: {
                    email: nyEmail,
                    username: nyUsername,
                    password: nyPassword,
                    display_name: 'NY Event Visitor',
                    country: 'US',
                },
            },
        });
        expect(registerResponse.ok()).toBeTruthy();

        const registerJson = await registerResponse.json();
        const registrationToken = registerJson.token || registerJson.data?.token;

        const relocateResponse = await request.patch(`${API_ORIGIN}/api/v1/me/political-location`, {
            headers: { Authorization: `Bearer ${registrationToken}` },
            data: { state: 'NY', country: 'US' },
        });
        expect(relocateResponse.ok()).toBeTruthy();

        const loginResponse = await request.post(`${API_ORIGIN}/api/users/login`, {
            data: { email: nyEmail, password: nyPassword },
        });
        const loginJson = await loginResponse.json();
        const nyToken = loginJson.token || loginJson.data?.token;
        const nyUser = loginJson.user || loginJson.data?.user;

        const nyContext = await browser.newContext({
            baseURL: BASE_URL,
            storageState: buildStorageStateFromTemplate(ALICE_STATE_FILE, { token: nyToken, user: nyUser }),
            viewport: { width: 1280, height: 2400 },
        });
        const nyPage = await nyContext.newPage();

        await nyPage.goto(`/events/${texasEvent.id}`);

        await expect(nyPage.getByTestId('event-discussion-locked-banner')).toBeVisible({
            timeout: 30_000,
        });
        await expect(nyPage.getByTestId('event-discussion-locked-banner')).toContainText(
            'Discussion channel restricted to local state participants.'
        );

        // No composer/thread is mounted for the outsider.
        await expect(nyPage.locator('textarea')).toHaveCount(0);

        // Server-side enforcement for events too.
        const deniedWrite = await request.post(
            `${API_ORIGIN}/api/v1/events_comments/${texasEvent.id}/comment`,
            {
                headers: { Authorization: `Bearer ${nyToken}`, 'Content-Type': 'application/json' },
                data: { content: 'Cross-state event intrusion attempt' },
            }
        );
        expect(deniedWrite.status()).toBe(403);

        await nyContext.close();
    });
});
