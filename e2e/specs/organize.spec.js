import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Organize Actions Feature Lifecycle Spec:
 *
 * 1. Actions Directory Listing & Card Display:
 *    - Verify that the main organize page accurately lists all pre-seeded action events across types (protest, town hall, rally, meeting).
 *
 * 2. Action Details Workflow:
 *    - Click on an organize action card body (excluding specific interaction buttons).
 *    - Assert navigation to the action details page.
 *    - Verify that this page displays rich event details (objective text, exact date, start time, and location profile).
 *    - Click the back navigation trigger and verify return to the main organize page.
 *
 * 3. Online vs. In-Person Structural Split:
 *    - Online Actions: Verify that online actions do not require or display a physical venue/address. Assert creating an online action succeeds without an address.
 *    - In-Person Actions: Verify that in-person actions require and visually display physical venue and address. Assert creating an in-person action without venue or address fails validation.
 *
 * 4. Action Card Interactive Toggles (Attend & Interested Buttons):
 *    - Locate "Attend" and "Interested" triggers directly on the cards and on the details page.
 *    - Click triggers, verify dispatch of authenticated network mutations with Bearer auth headers.
 *    - Assert visual state changes (active styling, shifting text to "Attending ✓" / "Interested ✓").
 *    - Assert toggle-off state when clicked again.
 *
 * 5. Create Action Flow & Form Validation:
 *    - Open "Create new action" form and complete all fields: title, objective, type, format, date, start time.
 *    - Submit form, assert dynamic immediate appearance on the organize directory page, and confirm persistence across page reload.
 *    - Test negative scenarios with missing required fields displaying UI errors and backend returning 422.
 *
 * 6. Local Proximity Filtering:
 *    - Dynamically display actions "local" to active user (Austin, TX within 60-mile radius).
 *    - Verify Local scope includes Austin actions and excludes San Antonio and San Francisco actions.
 *    - Verify State scope includes Austin and San Antonio actions, and excludes California actions.
 *    - Verify Country scope includes all actions.
 */

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    geolocation: { latitude: 30.2672, longitude: -97.7431 },
    permissions: ['geolocation'],
    viewport: { width: 1280, height: 1800 },
});

// eslint-disable-next-line no-empty-pattern
test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe.serial('Organize Actions Feature Lifecycle', () => {
    test.beforeEach(async ({ page }) => {
        // Deterministic geolocation configuration: Austin, TX
        await page.context().setGeolocation({ latitude: 30.2672, longitude: -97.7431 });
        await page.context().grantPermissions(['geolocation']);
    });

    const actionCard = (page, title) => page.locator('[data-testid="action-card"]').filter({ hasText: title }).first();

    // =========================================================================
    // SCENARIO 1: ACTIONS DIRECTORY LISTING & CARD DISPLAY
    // =========================================================================
    test('Scenario 1: Actions Directory Listing accurately lists all pre-seeded action events as cards', async ({ page }) => {
        await page.goto('/organize');
        await page.waitForLoadState('networkidle');

        // Verify page heading
        await expect(page.getByRole('heading', { name: /organize action/i })).toBeVisible({ timeout: 15_000 });

        // Switch to 'All' scope to observe all pre-seeded events across geographical locations
        const allTab = page.getByTestId('geo-tab-all');
        await expect(allTab).toBeVisible({ timeout: 10_000 });
        await allTab.click();

        // 1. Protest: Emergency Housing Protest (Austin, TX)
        const protestCard = actionCard(page, 'Emergency Housing Protest');
        await expect(protestCard).toBeVisible({ timeout: 10_000 });
        await expect(protestCard.getByTestId('action-type-badge')).toHaveText(/protest/i);
        await expect(protestCard.getByTestId('action-location')).toBeVisible();

        // 2. Town Hall: District 4 Safety Town Hall (Austin, TX)
        const townHallCard = actionCard(page, 'District 4 Safety Town Hall');
        await expect(townHallCard).toBeVisible({ timeout: 10_000 });
        await expect(townHallCard.getByTestId('action-type-badge')).toHaveText(/town hall/i);

        // 3. Rally: Healthcare Workers Solidarity Rally (Austin, TX)
        const rallyCard = actionCard(page, 'Healthcare Workers Solidarity Rally');
        await expect(rallyCard).toBeVisible({ timeout: 10_000 });
        await expect(rallyCard.getByTestId('action-type-badge')).toHaveText(/rally/i);

        // 4. Rally: Clean Energy Jobs Rally (San Antonio, TX)
        const saRallyCard = actionCard(page, 'Clean Energy Jobs Rally');
        await expect(saRallyCard).toBeVisible({ timeout: 10_000 });
        await expect(saRallyCard.getByTestId('action-type-badge')).toHaveText(/rally/i);

        // 5. Virtual Meeting: Digital Sovereignty Virtual Summit (Online)
        const virtualCard = actionCard(page, 'Digital Sovereignty Virtual Summit');
        await expect(virtualCard).toBeVisible({ timeout: 10_000 });
        await expect(virtualCard.getByTestId('action-type-badge')).toHaveText(/meeting/i);

        // Issue pills filter every card into exactly one canonical bucket.
        await page.getByTestId('issue-filter-housing').click();
        await expect(actionCard(page, 'Emergency Housing Protest')).toBeVisible({ timeout: 10_000 });
        await expect(actionCard(page, 'Healthcare Workers Solidarity Rally')).not.toBeVisible();

        await page.getByTestId('issue-filter-all').click();
        await expect(actionCard(page, 'Healthcare Workers Solidarity Rally')).toBeVisible({ timeout: 10_000 });
    });

    // =========================================================================
    // SCENARIO 2: ACTION DETAILS WORKFLOW (CLICKING CARD ANYWHERE OPENS DETAILS)
    // =========================================================================
    test('Scenario 2: Clicking action card opens rich Action Details page and returns cleanly', async ({ page }) => {
        await page.goto('/organize');
        await page.waitForLoadState('networkidle');

        // Switch to All tab to ensure test card is visible
        const allTab = page.getByTestId('geo-tab-all');
        await expect(allTab).toBeVisible({ timeout: 10_000 });
        await allTab.click();

        const card = actionCard(page, 'Emergency Housing Protest');
        await expect(card).toBeVisible({ timeout: 10_000 });

        // Click on the card body (excluding the specific interaction buttons)
        const cardBody = card.getByTestId('action-card-body');
        await expect(cardBody).toBeVisible();
        await cardBody.click();

        // Assert navigation to Action Details Page
        await expect(page).toHaveURL(/\/organize\/.+/);
        await expect(page.getByRole('heading', { level: 1 })).toContainText('Emergency Housing Protest');

        // Verify rich event details are successfully rendered
        await expect(page.getByTestId('action-type-badge')).toHaveText(/protest/i);
        await expect(page.getByTestId('action-time')).toBeVisible();
        await expect(page.getByTestId('action-location')).toBeVisible();
        await expect(page.getByTestId('action-description')).toBeVisible();
        await expect(page.getByTestId('action-description')).not.toBeEmpty();
        await expect(page.getByTestId('action-organizer-avatar')).toBeVisible();
        await expect(page.getByTestId('action-roster-avatar')).toBeVisible();

        // Verify back button cleanly navigates back to Organize directory
        const backBtn = page.getByTestId('back-to-organize-btn');
        await expect(backBtn).toBeVisible();
        await backBtn.click();

        await expect(page).toHaveURL(/\/organize/);
        await expect(page.getByRole('heading', { name: /organize action/i })).toBeVisible();
    });

    // =========================================================================
    // SCENARIO 3: ONLINE VS. IN-PERSON STRUCTURAL SPLIT
    // =========================================================================
    test('Scenario 3: Online vs In-Person Structural Split enforces logistics requirements', async ({ page }) => {
        await page.goto('/organize/create');
        await page.waitForLoadState('networkidle');

        const uniqueOnlineTitle = `Online Civic Tech Coordination ${Date.now()}`;

        // Step 1: Complete title and objective
        await page.getByTestId('action-title-input').fill(uniqueOnlineTitle);
        await page.getByTestId('action-description-input').fill('Coordinate decentralized open-source infrastructure and disaster response networks.');
        await page.getByTestId('action-type-meeting').click();

        await page.getByTestId('next-step-btn').click();

        // Step 2: Under In-Person mode by default
        await expect(page.getByTestId('venue-input')).toBeVisible();
        await expect(page.getByTestId('address-input')).toBeVisible();
        await expect(page.getByTestId('meeting-link-input')).not.toBeVisible();

        // Attempting to launch an in-person action without venue or address must fail validation
        await page.getByTestId('launch-action-btn').click();
        await expect(page.getByTestId('venue-error')).toBeVisible();
        await expect(page.getByTestId('address-error')).toBeVisible();

        // Switch to Online/Virtual format
        await page.getByTestId('format-online-btn').click();

        // Physical venue and address inputs must NOT be displayed for online actions
        await expect(page.getByTestId('venue-input')).not.toBeVisible();
        await expect(page.getByTestId('address-input')).not.toBeVisible();
        await expect(page.getByTestId('meeting-link-input')).toBeVisible();

        // Supply meeting link, date and time
        await page.getByTestId('meeting-link-input').fill('https://meet.jit.si/kollective-civic-tech');

        // Pick date using the date picker Today button
        await page.getByTestId('action-date-picker').click();
        await page.getByTestId('pick-future-btn').click();

        await page.getByTestId('action-time-input').click();
        await page.getByTestId('time-option-19-00').click();

        await page.getByTestId('action-end-date-picker').click();
        await page.getByTestId('pick-future-btn').click();

        await page.getByTestId('action-end-time-input').click();
        await page.getByTestId('time-option-21-00').click();

        // Submitting an online action WITHOUT any physical address succeeds perfectly
        await page.getByTestId('launch-action-btn').click();

        // Assert redirect to organize directory and presence of the created online action
        await expect(page).toHaveURL(/\/organize/);
        await expect(actionCard(page, uniqueOnlineTitle)).toBeVisible({ timeout: 15_000 });
    });

    // =========================================================================
    // SCENARIO 4: ACTION CARD INTERACTIVE TOGGLES (ATTEND & INTERESTED BUTTONS)
    // =========================================================================
    test('Scenario 4: Attend and Interested buttons dispatch authenticated network mutations and toggle UI states', async ({ page }) => {
        await page.goto('/organize');
        await page.waitForLoadState('networkidle');

        // Switch to All tab to ensure we target our test card reliably
        const allTab = page.getByTestId('geo-tab-all');
        await expect(allTab).toBeVisible({ timeout: 10_000 });
        await allTab.click();

        const card = actionCard(page, 'Clean Energy Jobs Rally');
        await expect(card).toBeVisible({ timeout: 10_000 });

        const attendBtn = card.getByTestId('attend-btn');
        const interestedBtn = card.getByTestId('interested-btn');

        await expect(attendBtn).toBeVisible();
        await expect(interestedBtn).toBeVisible();

        // 1. Toggle "Attend" -> Attending
        const attendPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/actions/') && res.url().includes('/rsvp') && res.request().method() === 'POST'
        );
        await attendBtn.click();
        const attendRes = await attendPromise;
        expect(attendRes.status()).toBe(200);

        // Verify request payload and Authorization Bearer header
        const attendReq = attendRes.request();
        expect(attendReq.headers()['authorization']).toMatch(/^Bearer\s+[A-Za-z0-9_.-]+/);
        expect(attendReq.postDataJSON()).toEqual({ status: 'Attending' });

        await expect(attendBtn).toContainText('Attending ✓');

        // 2. Toggle "Attend" again -> Revert to None
        const cancelAttendPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/actions/') && res.url().includes('/rsvp') && res.request().method() === 'POST'
        );
        await attendBtn.click();
        const cancelAttendRes = await cancelAttendPromise;
        expect(cancelAttendRes.status()).toBe(200);
        await expect(attendBtn).toHaveText(/Attend$/);

        // 3. Toggle "Interested" -> Interested
        const interestedPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/actions/') && res.url().includes('/rsvp') && res.request().method() === 'POST'
        );
        await interestedBtn.click();
        const interestedRes = await interestedPromise;
        expect(interestedRes.status()).toBe(200);

        const interestedReq = interestedRes.request();
        expect(interestedReq.headers()['authorization']).toMatch(/^Bearer\s+[A-Za-z0-9_.-]+/);
        expect(interestedReq.postDataJSON()).toEqual({ status: 'Interested' });

        await expect(interestedBtn).toHaveAttribute('aria-label', 'Remove saved interest');

        // 4. Toggle "Interested" again -> Revert
        const cancelInterestedPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/actions/') && res.url().includes('/rsvp') && res.request().method() === 'POST'
        );
        await interestedBtn.click();
        const cancelInterestedRes = await cancelInterestedPromise;
        expect(cancelInterestedRes.status()).toBe(200);
        await expect(interestedBtn).toHaveAttribute('aria-label', 'Save campaign');

        // 5. Verify interaction inside the details page
        await card.getByTestId('action-card-body').click();
        await expect(page).toHaveURL(/\/organize\/[A-Za-z0-9]+/);
        await expect(page.getByRole('heading', { level: 1 })).toContainText('Clean Energy Jobs Rally');

        const detailsAttendBtn = page.getByTestId('attend-btn');
        await expect(detailsAttendBtn).toBeVisible();

        const detailsAttendPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/actions/') && res.url().includes('/rsvp') && res.request().method() === 'POST'
        );
        await detailsAttendBtn.click();
        const detailsAttendRes = await detailsAttendPromise;
        expect(detailsAttendRes.status()).toBe(200);
        await expect(detailsAttendBtn).toContainText('Attending ✓');

        // Toggle off from details page
        const detailsCancelPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/actions/') && res.url().includes('/rsvp') && res.request().method() === 'POST'
        );
        await detailsAttendBtn.click();
        const detailsCancelRes = await detailsCancelPromise;
        expect(detailsCancelRes.status()).toBe(200);
        await expect(detailsAttendBtn).toHaveText(/Attend Action/i);
    });

    // =========================================================================
    // SCENARIO 5: CREATE ACTION FLOW & FORM VALIDATION
    // =========================================================================
    test('Scenario 5: Create Action Flow creates in-person action, validates boundaries, and persists across reload', async ({ page, request }) => {
        await page.goto('/organize/create');
        await page.waitForLoadState('networkidle');

        // Negative Scenario 1: Step 1 empty submission
        await page.getByTestId('next-step-btn').click();
        await expect(page.getByTestId('title-error')).toBeVisible();
        await expect(page.getByTestId('description-error')).toBeVisible();

        // Partial input still blocks next step
        await page.getByTestId('action-title-input').fill('Incomplete Action');
        await page.getByTestId('next-step-btn').click();
        await expect(page.getByTestId('description-error')).toBeVisible();
        await expect(page.getByTestId('action-time-input')).not.toBeVisible(); // Still on step 1

        // Provide objective to advance to Step 2
        await page.getByTestId('action-description-input').fill('Objective without logistics');
        await page.getByTestId('next-step-btn').click();

        // Negative Scenario 2: Step 2 empty submission
        await page.getByTestId('launch-action-btn').click();
        await expect(page.getByTestId('venue-error')).toBeVisible();
        await expect(page.getByTestId('address-error')).toBeVisible();
        await expect(page.getByTestId('date-error')).toBeVisible();
        await expect(page.getByTestId('time-error')).toBeVisible();

        // Intercept network requests and confirm valid endpoint and Bearer token
        let capturedAuthHeader = null;
        let capturedEndpoint = null;

        await page.route('**/api/v1/actions', async (route) => {
            const req = route.request();
            if (req.method() === 'POST') {
                capturedEndpoint = req.url();
                capturedAuthHeader = req.headers()['authorization'];
            }
            await route.continue();
        });

        // Fill remaining required fields to trigger genuine network call
        const uniqueTitle = `Austin Tenants Union Rally ${Date.now()}`;
        await page.goto('/organize/create');
        await page.waitForLoadState('networkidle');

        await page.getByTestId('action-title-input').fill(uniqueTitle);
        await page.getByTestId('action-description-input').fill('Community rally to protect affordable housing and demand tenant rights in Central Austin.');
        await page.getByTestId('action-type-rally').click();
        await page.getByTestId('next-step-btn').click();

        await page.getByTestId('format-in-person-btn').click();
        await page.getByTestId('venue-input').fill('Wooldridge Square Park');
        await page.getByTestId('address-input').fill('900 Guadalupe St, Austin, TX 78701');
        await page.getByTestId('action-date-picker').click();
        await page.getByTestId('pick-future-btn').click();

        await page.getByTestId('action-time-input').click();
        await page.getByTestId('time-option-16-30').click();

        await page.getByTestId('action-end-date-picker').click();
        await page.getByTestId('pick-future-btn').click();

        await page.getByTestId('action-end-time-input').click();
        await page.getByTestId('time-option-18-00').click();

        await page.getByTestId('launch-action-btn').click();

        // Immediate dynamic appearance on organize directory page
        await expect(page).toHaveURL(/\/organize/);
        const newCard = actionCard(page, uniqueTitle);
        await expect(newCard).toBeVisible({ timeout: 15_000 });
        await expect(newCard.getByTestId('action-type-badge')).toHaveText(/rally/i);

        // Confirm full persistence across a browser reload
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(actionCard(page, uniqueTitle)).toBeVisible({ timeout: 15_000 });

        // Assert authentic Bearer auth header and correct endpoint
        expect(capturedEndpoint).toContain('/api/v1/actions');
        expect(capturedAuthHeader).toMatch(/^Bearer\s+[A-Za-z0-9_.-]+/);

        // Backend negative check: bad request without required title/category returns 422 and generates no record
        const badPayloadResponse = await request.post('http://127.0.0.1:4002/api/v1/actions', {
            headers: {
                Authorization: capturedAuthHeader,
                'Content-Type': 'application/json'
            },
            data: {
                action: {
                    title: '', // Invalid empty title
                    category: 'protest'
                }
            }
        });

        expect(badPayloadResponse.status()).toBe(422);
        const badJson = await badPayloadResponse.json();
        expect(badJson).toHaveProperty('errors');
    });

    // =========================================================================
    // SCENARIO 6: LOCAL PROXIMITY FILTERING
    // =========================================================================
    test('Scenario 6: Local Proximity Filtering dynamically filters actions by user location', async ({ page }) => {
        await page.goto('/organize');
        await page.waitForLoadState('networkidle');

        // Alice is based in Austin, TX (-97.7431, 30.2672).
        // Default active tab for authenticated user is 'Local' (60-mile radius).
        const localTab = page.getByTestId('geo-tab-local');
        await expect(localTab).toBeVisible({ timeout: 10_000 });
        await localTab.click();

        // 1. In Local scope: Austin actions (< 60 miles) MUST be visible
        await expect(actionCard(page, 'Emergency Housing Protest')).toBeVisible({ timeout: 10_000 });
        await expect(actionCard(page, 'District 4 Safety Town Hall')).toBeVisible();
        await expect(actionCard(page, 'Healthcare Workers Solidarity Rally')).toBeVisible();

        // Non-local actions MUST NOT be visible under Local tab:
        // Clean Energy Jobs Rally is in San Antonio (~75 miles away - outside 60-mile radius)
        await expect(actionCard(page, 'Clean Energy Jobs Rally')).not.toBeVisible();
        // Pacific Climate Action Protest is in San Francisco, CA (out of state)
        await expect(actionCard(page, 'Pacific Climate Action Protest')).not.toBeVisible();

        // 2. Switch to 'State' tab (Texas boundaries)
        const stateTab = page.getByTestId('geo-tab-state');
        await stateTab.click();

        // San Antonio rally is in Texas, so it MUST be visible under State tab
        await expect(actionCard(page, 'Clean Energy Jobs Rally')).toBeVisible({ timeout: 10_000 });
        // California protest MUST NOT be visible under Texas state tab
        await expect(actionCard(page, 'Pacific Climate Action Protest')).not.toBeVisible();

        // 3. Switch to 'National' tab
        const nationalTab = page.getByTestId('geo-tab-country');
        await nationalTab.click();

        // National is the "rest of the country" tier: other states and
        // national-targeted items, excluding the user's own state.
        await expect(actionCard(page, 'Pacific Climate Action Protest')).toBeVisible({ timeout: 10_000 });
        await expect(actionCard(page, 'Emergency Housing Protest')).not.toBeVisible();
        await expect(actionCard(page, 'Clean Energy Jobs Rally')).not.toBeVisible();
    });
});
