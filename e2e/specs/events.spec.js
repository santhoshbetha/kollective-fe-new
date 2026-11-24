import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { makeMountainPng } from './helpers/mediaHelper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Events Feature Lifecycle Spec:
 *  1. Events Listing: Verify all pre-seeded events are correctly listed.
 *  2. State-Based Search Filtering: Verify text search strictly scopes results to user's state.
 *  3. Category Filtering: Verify category selection and compound filtering with text search.
 *  4. Calendar Date Filtering: Verify date picker filters to events matching chosen date.
 *  5. Distance & Location Filtering: Verify ordering and inclusion at 5, 25, and 100 miles.
 *  6. Create Event Flow: Fill all fields, submit, dynamically render on /events, persist on reload.
 *  7. Form Validation Boundaries: Enforce timing/date negative validations and verify auth headers.
 *
 * Deterministic test user location: Austin, TX (30.2672, -97.7431).
 */
test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    geolocation: { latitude: 30.2672, longitude: -97.7431 },
    permissions: ['geolocation'],
    viewport: { width: 1280, height: 2400 },
});

test.beforeEach(async ({}, testInfo) => {
    // Run only under the alice project (shared seeded DB, serial execution).
    if (testInfo.project.name !== 'alice') {
        test.skip();
    }
});

test.describe.serial('Events Feature Lifecycle', () => {
    test.beforeEach(async ({ page }) => {
        // Ensure geolocation is active on context
        await page.context().setGeolocation({ latitude: 30.2672, longitude: -97.7431 });
        await page.context().grantPermissions(['geolocation']);
    });

    const eventCard = (page, title) => page.locator('article').filter({ hasText: title });

    test('Scenario 1: Events Listing lists pre-seeded events across multiple states', async ({ page }) => {
        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Verify page heading
        await expect(page.getByRole('heading', { name: /discover events/i })).toBeVisible({ timeout: 15_000 });

        // Verify pre-seeded events exist in the listing
        // Golden State Ecology Conference (Dec 1) is at the top (descending start_time order)
        await expect(eventCard(page, 'Golden State Ecology Conference')).toBeVisible({ timeout: 15_000 });
        await expect(eventCard(page, 'Central Texas Music Festival')).toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).toBeVisible();

        // Older events (Nov 15) are lower in the feed
        const svCard = eventCard(page, 'Silicon Valley AI Summit');
        await svCard.scrollIntoViewIfNeeded();
        await expect(svCard).toBeVisible();

        const dtCard = eventCard(page, 'Downtown Austin Tech Meetup');
        await dtCard.scrollIntoViewIfNeeded();
        await expect(dtCard).toBeVisible();
    });

    test('Scenario 2: State-Based Search Filtering strictly scopes text searches to the user state', async ({ page }) => {
        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Expand the search/filter accordion
        const accordionBtn = page.getByTestId('find-events-accordion');
        await expect(accordionBtn).toBeVisible({ timeout: 15_000 });
        await accordionBtn.click();

        const searchInput = page.getByTestId('event-search-input');
        await expect(searchInput).toBeVisible();

        // 1. Search for 'Silicon' (Silicon Valley AI Summit is in CA; Alice is in TX)
        await searchInput.fill('Silicon');

        // The CA summit must NOT be shown in the feed
        await expect(eventCard(page, 'Silicon Valley AI Summit')).not.toBeVisible();
        // Dropdown notice reflects strictly scoped search
        await expect(page.getByText(/no events found in tx matching/i)).toBeVisible();

        // 2. Search for 'Downtown' (Downtown Austin Tech Meetup is in TX)
        await searchInput.fill('Downtown');
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).toBeVisible();
        await expect(eventCard(page, 'Central Texas Music Festival')).not.toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).not.toBeVisible();

        // 3. Clear search query
        await searchInput.fill('');
        await expect(eventCard(page, 'Central Texas Music Festival')).toBeVisible();
    });

    test('Scenario 3: Category Filtering narrows down results and combines accurately with search', async ({ page }) => {
        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Expand search accordion
        await page.getByTestId('find-events-accordion').click();

        // Select 'Technology' category
        const techCategoryBtn = page.getByRole('button', { name: 'Technology', exact: true });
        await expect(techCategoryBtn).toBeVisible();
        await techCategoryBtn.click();

        // Technology events should be visible
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).toBeVisible();
        // Music and Community events should be excluded
        await expect(eventCard(page, 'Central Texas Music Festival')).not.toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).not.toBeVisible();

        // Compound Filtering: combine Technology category with text search 'Austin'
        const searchInput = page.getByTestId('event-search-input');
        await searchInput.fill('Austin');
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).toBeVisible();

        // Non-matching compound query: search 'San Antonio' while Technology is active
        await searchInput.fill('San Antonio');
        await expect(page.getByText('NO_EVENTS_FOUND_MATCHING_CRITERIA')).toBeVisible();

        // Reset category and search query
        await searchInput.fill('');
        const allCategoryBtn = page.getByRole('button', { name: 'All', exact: true });
        await allCategoryBtn.click();
        await expect(eventCard(page, 'Central Texas Music Festival')).toBeVisible();
    });

    test('Scenario 4: Calendar Date Filtering displays only events matching the chosen date', async ({ page }) => {
        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Expand search accordion
        await page.getByTestId('find-events-accordion').click();

        // Open calendar popover
        const datePickerTrigger = page.getByTestId('date-picker-trigger');
        await expect(datePickerTrigger).toBeVisible();
        await datePickerTrigger.click();

        const popoverContent = page.locator('[role="dialog"]').last();
        await expect(popoverContent).toBeVisible();

        // Advance to November 2026 if necessary
        const captionText = await popoverContent.innerText().catch(() => '');
        if (!captionText.includes('November 2026')) {
            const nextMonthBtn = popoverContent.locator('button.nav_button_next, button[name="next-month"], .rdp-nav_button_next').first();
            await nextMonthBtn.click();
        }

        // Click Day 20 (Central Texas Music Festival is on 2026-11-20)
        const day20Btn = popoverContent.locator('button').filter({ hasText: /^20$/ }).first();
        await day20Btn.click();

        // Verify Central Texas Music Festival is visible
        await expect(eventCard(page, 'Central Texas Music Festival')).toBeVisible();
        // Nov 15 & Nov 25 events should be filtered out
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).not.toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).not.toBeVisible();

        // Reset filters
        const resetBtn = page.getByTestId('reset-filters-btn');
        await resetBtn.click();
        const techCard = eventCard(page, 'Downtown Austin Tech Meetup');
        await expect(techCard).toBeVisible({ timeout: 15_000 });
    });

    test('Scenario 5: Distance & Location Filtering orders and includes events at each radius', async ({ page }) => {
        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Expand search accordion
        await page.getByTestId('find-events-accordion').click();

        const distanceSelect = page.getByTestId('distance-select');
        await expect(distanceSelect).toBeVisible();

        // 1. Select 5 miles (Alice is at 100 Congress Ave, Austin: 30.2672, -97.7431)
        await distanceSelect.selectOption('5');
        // Downtown Austin Tech Meetup (~0.1 mi away) must be included
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).toBeVisible();
        // Round Rock (~17 mi) and San Antonio (~70 mi) must be excluded
        await expect(eventCard(page, 'Central Texas Music Festival')).not.toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).not.toBeVisible();
        await expect(eventCard(page, 'Silicon Valley AI Summit')).not.toBeVisible();

        // 2. Select 25 miles
        await distanceSelect.selectOption('25');
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).toBeVisible();
        await expect(eventCard(page, 'Central Texas Music Festival')).toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).not.toBeVisible();

        // Verify ordering: Austin comes before Round Rock
        const cards25 = await page.locator('article h2').allTextContents();
        const austinIdx = cards25.findIndex(t => t.includes('Downtown Austin Tech Meetup'));
        const roundRockIdx = cards25.findIndex(t => t.includes('Central Texas Music Festival'));
        expect(austinIdx).toBeGreaterThanOrEqual(0);
        expect(roundRockIdx).toBeGreaterThanOrEqual(0);
        expect(austinIdx).toBeLessThan(roundRockIdx);

        // 3. Select 100 miles
        await distanceSelect.selectOption('100');
        await expect(eventCard(page, 'Downtown Austin Tech Meetup')).toBeVisible();
        await expect(eventCard(page, 'Central Texas Music Festival')).toBeVisible();
        await expect(eventCard(page, 'San Antonio Cultural Community Fair')).toBeVisible();
        // CA events must be excluded
        await expect(eventCard(page, 'Silicon Valley AI Summit')).not.toBeVisible();
        await expect(eventCard(page, 'Golden State Ecology Conference')).not.toBeVisible();

        // Verify distance ordering at 100 miles: Austin < Round Rock < San Antonio
        const cards100 = await page.locator('article h2').allTextContents();
        const idxAustin = cards100.findIndex(t => t.includes('Downtown Austin Tech Meetup'));
        const idxRoundRock = cards100.findIndex(t => t.includes('Central Texas Music Festival'));
        const idxSanAntonio = cards100.findIndex(t => t.includes('San Antonio Cultural Community Fair'));
        expect(idxAustin).toBeLessThan(idxRoundRock);
        expect(idxRoundRock).toBeLessThan(idxSanAntonio);

        // Reset distance filter
        await page.getByTestId('reset-filters-btn').click();
    });

    test('Scenario 6: Create Event Flow fills all details, displays new event, and persists across reload', async ({ page }) => {
        const timestamp = Date.now();
        const uniqueTitle = `Austin Sovereign Summit #${timestamp}`;
        const uniqueDesc = `Exploring decentralized systems and localized resilience #${timestamp}`;

        await page.goto('/events');
        await page.waitForLoadState('networkidle');

        // Click Create Event button
        await page.getByTestId('create-event-btn').click();
        await expect(page).toHaveURL(/.*\/events\/create/);

        // Upload valid event banner image
        const bannerBuffer = makeMountainPng();
        await page.getByTestId('event-banner-input').setInputFiles({
            name: 'austin-summit-banner.png',
            mimeType: 'image/png',
            buffer: bannerBuffer,
        });

        // Confirm crop dialog appears and apply crop
        const applyCropBtn = page.getByTestId('apply-crop-btn');
        await expect(applyCropBtn).toBeVisible({ timeout: 10_000 });
        await applyCropBtn.click();
        await expect(applyCropBtn).not.toBeVisible({ timeout: 10_000 });

        // Fill Title and Description
        await page.getByTestId('event-title-input').fill(uniqueTitle);
        await page.getByTestId('event-description-input').fill(uniqueDesc);

        // Select Category: Technology
        await page.getByTestId('category-trigger').click();
        const catPop = page.locator('[role="dialog"]').last();
        await catPop.getByRole('button', { name: 'Technology', exact: true }).click();

        // Select Start Date: advance to Nov 2026, click Day 28
        await page.getByTestId('start-date-trigger').click();
        const startPop = page.locator('[role="dialog"]').last();
        if (!(await startPop.innerText()).includes('November 2026')) {
            const nextBtn = startPop.locator('button.nav_button_next, button[name="next-month"], .rdp-nav_button_next').first();
            await nextBtn.click();
        }
        await startPop.locator('button').filter({ hasText: /^28$/ }).first().click();

        // Select Start Time: 9:00 AM
        await page.getByTestId('start-time-trigger').click();
        const startTimePop = page.locator('[role="dialog"]').last();
        await startTimePop.getByRole('button', { name: '9:00 AM', exact: true }).click();

        // Select End Date: advance to Nov 2026, click Day 28
        await page.getByTestId('end-date-trigger').click();
        const endPop = page.locator('[role="dialog"]').last();
        if (!(await endPop.innerText()).includes('November 2026')) {
            const nextBtn = endPop.locator('button.nav_button_next, button[name="next-month"], .rdp-nav_button_next').first();
            await nextBtn.click();
        }
        await endPop.locator('button').filter({ hasText: /^28$/ }).first().click();

        // Select End Time: 5:00 PM
        await page.getByTestId('end-time-trigger').click();
        const endTimePop = page.locator('[role="dialog"]').last();
        await endTimePop.getByRole('button', { name: '5:00 PM', exact: true }).click();

        // Fill Location and Capacity
        await page.getByTestId('event-location-input').fill('800 Congress Ave, Austin, TX 78701');
        await page.getByTestId('event-capacity-input').fill('250');

        // Track POST network request to verify authentic Bearer token header
        const requestPromise = page.waitForRequest(req =>
            req.url().includes('/api/v1/events') && req.method() === 'POST'
        );

        // Submit form
        await page.getByTestId('event-submit-btn').click();

        const eventRequest = await requestPromise;
        expect(eventRequest.headers()['authorization']).toMatch(/^Bearer\s+/);

        // Verify success toast
        await expect(page.getByText('Event successfully launched!')).toBeVisible({ timeout: 10_000 });

        // Wait for redirect to /events
        await expect(page).toHaveURL(/.*\/events$/, { timeout: 15_000 });

        // Verify new event appears dynamically in events feed
        const createdCard = eventCard(page, uniqueTitle);
        await expect(createdCard).toBeVisible({ timeout: 15_000 });

        // Verify banner image renders properly with positive natural dimensions and test storage prefix
        const cardImg = createdCard.locator('img');
        await expect(cardImg).toBeVisible({ timeout: 10_000 });
        const cardImgSrc = await cardImg.getAttribute('src');
        expect(cardImgSrc).toMatch(/\/media\/kollective-test\//);
        const cardNaturalWidth = await cardImg.evaluate(img => img.naturalWidth);
        expect(cardNaturalWidth).toBeGreaterThan(0);

        // Verify persistence across page reload
        await page.reload();
        await page.waitForLoadState('networkidle');
        const reloadedCard = eventCard(page, uniqueTitle);
        await expect(reloadedCard).toBeVisible({ timeout: 15_000 });
        const reloadedImg = reloadedCard.locator('img');
        await expect(reloadedImg).toBeVisible({ timeout: 10_000 });
        const reloadedNaturalWidth = await reloadedImg.evaluate(img => img.naturalWidth);
        expect(reloadedNaturalWidth).toBeGreaterThan(0);

        // Navigate to details page and verify banner image renders properly
        await reloadedCard.click();
        await expect(page).toHaveURL(/.*\/events\/\d+/, { timeout: 15_000 });
        const detailsImg = page.locator('img[alt*="banner background"], img[alt*="' + uniqueTitle + '"]').first();
        await expect(detailsImg).toBeVisible({ timeout: 15_000 });
        const detailsImgSrc = await detailsImg.getAttribute('src');
        expect(detailsImgSrc).toMatch(/\/media\/kollective-test\//);
        const detailsNaturalWidth = await detailsImg.evaluate(img => img.naturalWidth);
        expect(detailsNaturalWidth).toBeGreaterThan(0);
    });

    test('Scenario 7: Form Validation Boundaries reject invalid times/dates and enforce backend validations', async ({ page, request }) => {
        await page.goto('/events/create');
        await page.waitForLoadState('networkidle');

        // Negative Scenario 0: Unsupported banner file format rejected with UI error
        await page.getByTestId('event-banner-input').setInputFiles({
            name: 'unsupported-doc.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('Unsupported plain text file content'),
        });

        // Verify UI error displayed and crop modal not triggered
        const bannerError = page.getByTestId('image-upload-error');
        await expect(bannerError).toBeVisible({ timeout: 10_000 });
        await expect(bannerError).toContainText(/file format not supported/i);
        await expect(page.getByTestId('apply-crop-btn')).not.toBeVisible();

        // Fill remaining required fields to confirm banner error specifically halts submission
        await page.getByTestId('event-title-input').fill('Blocked Banner Event');
        await page.getByTestId('event-description-input').fill('Event creation blocked by invalid banner file');
        await page.getByTestId('event-location-input').fill('Austin, TX');

        // Submit form and confirm error toast blocks submission
        await page.getByTestId('event-submit-btn').click();
        await expect(page.getByText(/file format not supported/i).first()).toBeVisible({ timeout: 10_000 });
        await expect(page).toHaveURL(/.*\/events\/create/);

        // Reset form for subsequent date/time boundary tests
        await page.goto('/events/create');
        await page.waitForLoadState('networkidle');

        // Negative Scenario A: End time occurring before start time on the same date
        await page.getByTestId('event-title-input').fill('Invalid Time Event');
        await page.getByTestId('event-description-input').fill('End time before start time');

        // Category: Technology
        await page.getByTestId('category-trigger').click();
        let pop = page.locator('[role="dialog"]').last();
        await pop.getByRole('button', { name: 'Technology', exact: true }).click();

        // Start Date: Nov 28, 2026
        await page.getByTestId('start-date-trigger').click();
        pop = page.locator('[role="dialog"]').last();
        if (!(await pop.innerText()).includes('November 2026')) {
            await pop.locator('button.nav_button_next, button[name="next-month"], .rdp-nav_button_next').first().click();
        }
        await pop.locator('button').filter({ hasText: /^28$/ }).first().click();

        // Start Time: 6:00 PM (18:00)
        await page.getByTestId('start-time-trigger').click();
        pop = page.locator('[role="dialog"]').last();
        await pop.getByRole('button', { name: '6:00 PM', exact: true }).click();

        // End Date: Nov 28, 2026
        await page.getByTestId('end-date-trigger').click();
        pop = page.locator('[role="dialog"]').last();
        if (!(await pop.innerText()).includes('November 2026')) {
            await pop.locator('button.nav_button_next, button[name="next-month"], .rdp-nav_button_next').first().click();
        }
        await pop.locator('button').filter({ hasText: /^28$/ }).first().click();

        // End Time: 2:00 PM (14:00) -> before start time!
        await page.getByTestId('end-time-trigger').click();
        pop = page.locator('[role="dialog"]').last();
        await pop.getByRole('button', { name: '2:00 PM', exact: true }).click();

        // Location
        await page.getByTestId('event-location-input').fill('Austin, TX');

        // Submit and assert UI error toast
        await page.getByTestId('event-submit-btn').click();
        await expect(page.getByText('End time must be after start time.')).toBeVisible();
        await expect(page).toHaveURL(/.*\/events\/create/);

        // Negative Scenario B: Date in the past
        await page.getByTestId('start-date-trigger').click();
        pop = page.locator('[role="dialog"]').last();
        const prevMonthBtn = pop.locator('button.nav_button_previous, button[name="previous-month"], .rdp-nav_button_previous').first();
        await prevMonthBtn.click();
        await prevMonthBtn.click(); // two months back into past
        await pop.locator('button').filter({ hasText: /^10$/ }).first().click();

        await page.getByTestId('event-submit-btn').click();
        await expect(page.getByText('Event date cannot be in the past.')).toBeVisible();

        // Negative Scenario C: Direct Backend Rejection (422) for invalid times with Bearer token
        const aliceAuthPath = path.resolve(__dirname, '../.auth/alice.json');
        const authData = JSON.parse(fs.readFileSync(aliceAuthPath, 'utf8'));
        const tokenItem = authData.origins[0].localStorage.find(i => i.name === 'auth_token');
        const token = tokenItem?.value;

        const resEndTimeBeforeStart = await request.post('http://127.0.0.1:4002/api/v1/events', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            data: {
                event: {
                    title: 'Backend Validation Test',
                    start_time: '2026-12-01T18:00:00Z',
                    end_time: '2026-12-01T12:00:00Z',
                    category: 'Technology',
                    location: 'Austin, TX'
                }
            }
        });
        expect(resEndTimeBeforeStart.status()).toBe(422);
        const bodyA = await resEndTimeBeforeStart.json();
        expect(bodyA.errors.end_time).toContain('must be after start_time');

        const resEndTimePast = await request.post('http://127.0.0.1:4002/api/v1/events', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            data: {
                event: {
                    title: 'Backend Validation Test Past',
                    start_time: '2020-01-01T10:00:00Z',
                    end_time: '2020-01-01T12:00:00Z',
                    category: 'Technology',
                    location: 'Austin, TX'
                }
            }
        });
        expect(resEndTimePast.status()).toBe(422);
        const bodyB = await resEndTimePast.json();
        expect(bodyB.errors.end_time).toContain('cannot be in the past');
    });
});
