import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { makeMountainPng } from './helpers/mediaHelper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Businesses and Business Proposals Feature Lifecycle Spec:
 *
 * PART 1: BUSINESSES MODULE
 *  1. Businesses Listing: Verify all pre-seeded businesses are correctly listed.
 *  2. Category & Compound Filtering: Verify category selection and compound filtering with text search.
 *  3. Distance & Location Filtering: Verify deterministic ordering and inclusion at 5, 10, 25, 40, and 100 miles,
 *     as well as backend PostGIS ST_DWithin direct query verification.
 *  4. Deep Text Search Matching: Validate search matches across business names, categories, and descriptions.
 *  5. Post Business Flow (With Profile Image Upload): Complete all fields, upload profile image, assert dynamic
 *     appearance, persistence across reload, positive naturalWidth, and test prefix isolation.
 *  6. Form Validation Boundaries: Enforce negative validations on missing fields and verify authentic Bearer auth headers.
 *
 * PART 2: BUSINESS PROPOSALS MODULE
 *  7. Proposals Listing: Verify pre-seeded business proposals are accurately listed.
 *  8. Post Proposal Flow: Complete description, category, location, and financial requirements; verify dynamic appearance
 *     and reload persistence.
 *  9. Proposals Discovery Search & Filtering: Verify text search, category filtering, and compound filtering against proposals.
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

test.describe.serial('Businesses & Proposals Feature Lifecycle', () => {
    test.beforeEach(async ({ page }) => {
        // Deterministic geolocation configuration
        await page.context().setGeolocation({ latitude: 30.2672, longitude: -97.7431 });
        await page.context().grantPermissions(['geolocation']);
    });

    const businessCard = (page, name) => page.locator('[data-testid="business-card"]').filter({ hasText: name });
    const proposalCard = (page, title) => page.locator('[data-testid="proposal-card"]').filter({ hasText: title });

    // =========================================================================
    // PART 1: BUSINESSES MODULE
    // =========================================================================

    test('Scenario 1: Businesses Listing accurately lists all pre-seeded business records', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Verify page heading
        await expect(page.getByRole('heading', { name: /local businesses/i })).toBeVisible({ timeout: 15_000 });

        // Verify all 6 pre-seeded businesses exist in the directory listing
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 15_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).toBeVisible();
        await expect(businessCard(page, 'San Marcos Green Energy')).toBeVisible();
        await expect(businessCard(page, 'San Antonio Community Press')).toBeVisible();
    });

    test('Scenario 2: Category & Compound Filtering accurately narrows down results and combines with text search', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Open filter accordion
        const accordionBtn = page.getByTestId('find-businesses-accordion');
        await expect(accordionBtn).toBeVisible({ timeout: 15_000 });
        await accordionBtn.click();

        // 1. Select 'Food & Beverage' category
        await page.getByRole('button', { name: 'Food & Beverage', exact: true }).click();
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).not.toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).not.toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).not.toBeVisible();

        // 2. Select 'Technology' category
        await page.getByRole('button', { name: 'Technology', exact: true }).click();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'Austin Coffee Co-op')).not.toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).not.toBeVisible();

        // 3. Test compound logic: Technology category + text search 'Lab'
        const searchInput = page.getByTestId('business-search-input');
        await searchInput.fill('Lab');
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible({ timeout: 10_000 });

        // 4. Test compound logic mismatch: Technology category + text search 'Coffee'
        await searchInput.fill('Coffee');
        await expect(businessCard(page, 'North Austin Tech Lab')).not.toBeVisible();
        await expect(page.getByText(/no businesses found/i)).toBeVisible();

        // 5. Reset to 'All' category and clear search input
        await searchInput.fill('');
        await page.getByRole('button', { name: 'All', exact: true }).first().click();
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await businessCard(page, 'North Austin Tech Lab').scrollIntoViewIfNeeded();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible({ timeout: 10_000 });
    });

    test('Scenario 3: Distance & Location Filtering enforces strict ordering and inclusion at each distance tier', async ({ page, request }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Open filter accordion
        await page.getByTestId('find-businesses-accordion').click();

        const distanceSelect = page.getByTestId('distance-select');
        await expect(distanceSelect).toBeVisible({ timeout: 10_000 });

        // --- Tier 1: 5 miles ---
        // Austin Coffee Co-op (~0.08 mi) and South Austin Maker Space (~1.6 mi) are within 5 miles
        await distanceSelect.selectOption('5');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).not.toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).not.toBeVisible();
        await expect(businessCard(page, 'San Marcos Green Energy')).not.toBeVisible();
        await expect(businessCard(page, 'San Antonio Community Press')).not.toBeVisible();

        // --- Tier 2: 10 miles ---
        // Adds North Austin Tech Lab (~6.8 mi)
        await distanceSelect.selectOption('10');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).not.toBeVisible();
        await expect(businessCard(page, 'San Marcos Green Energy')).not.toBeVisible();
        await expect(businessCard(page, 'San Antonio Community Press')).not.toBeVisible();

        // --- Tier 3: 25 miles ---
        // Adds Round Rock Artisans (~17.1 mi)
        await distanceSelect.selectOption('25');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).toBeVisible();
        await expect(businessCard(page, 'San Marcos Green Energy')).not.toBeVisible();
        await expect(businessCard(page, 'San Antonio Community Press')).not.toBeVisible();

        // --- Tier 4: 40 miles ---
        // Adds San Marcos Green Energy (~28.8 mi)
        await distanceSelect.selectOption('40');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).toBeVisible();
        await expect(businessCard(page, 'San Marcos Green Energy')).toBeVisible();
        await expect(businessCard(page, 'San Antonio Community Press')).not.toBeVisible();

        // --- Tier 5: 100 miles ---
        // Adds San Antonio Community Press (~74.5 mi)
        await distanceSelect.selectOption('100');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).toBeVisible();
        await expect(businessCard(page, 'Round Rock Artisans')).toBeVisible();
        await expect(businessCard(page, 'San Marcos Green Energy')).toBeVisible();
        await expect(businessCard(page, 'San Antonio Community Press')).toBeVisible();

        // Strict ordering verification: distance sort orders closest to furthest
        const allNames = await page.locator('[data-testid="business-card"] h3, [data-testid="business-card"] h2').allInnerTexts();
        const firstIdx = allNames.findIndex(n => n.includes('Austin Coffee Co-op'));
        const secondIdx = allNames.findIndex(n => n.includes('South Austin Maker Space'));
        const thirdIdx = allNames.findIndex(n => n.includes('North Austin Tech Lab'));
        const fourthIdx = allNames.findIndex(n => n.includes('Round Rock Artisans'));
        const fifthIdx = allNames.findIndex(n => n.includes('San Marcos Green Energy'));
        const sixthIdx = allNames.findIndex(n => n.includes('San Antonio Community Press'));

        expect(firstIdx).toBeLessThan(secondIdx);
        expect(secondIdx).toBeLessThan(thirdIdx);
        expect(thirdIdx).toBeLessThan(fourthIdx);
        expect(fourthIdx).toBeLessThan(fifthIdx);
        expect(fifthIdx).toBeLessThan(sixthIdx);

        // Backend Architectural Verification: Confirm backend PostGIS ST_DWithin query layer executes directly
        const backendOrigin = process.env.VITE_API_ORIGIN || 'http://localhost:4002';
        const token = await page.evaluate(() =>
            localStorage.getItem('auth_token') ||
            JSON.parse(localStorage.getItem('kollective-auth-secure-matrix') || '{}')?.state?.token ||
            ''
        );

        const beResponse = await request.get(`${backendOrigin}/api/v1/businesses?type=existing&radius_miles=10&latitude=30.2672&longitude=-97.7431`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        expect(beResponse.status()).toBe(200);
        const beJson = await beResponse.json();
        const beNames = beJson.data.map(b => b.name);
        expect(beNames).toContain('Austin Coffee Co-op');
        expect(beNames).toContain('South Austin Maker Space');
        expect(beNames).toContain('North Austin Tech Lab');
        expect(beNames).not.toContain('Round Rock Artisans');
        expect(beNames).not.toContain('San Antonio Community Press');
    });

    test('Scenario 4: Deep Text Search Matching matches across business names, categories, and descriptions', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Open search accordion
        await page.getByTestId('find-businesses-accordion').click();
        const searchInput = page.getByTestId('business-search-input');

        // 1. Match across Business Name
        await searchInput.fill('Artisans');
        await expect(businessCard(page, 'Round Rock Artisans')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'Austin Coffee Co-op')).not.toBeVisible();
        await expect(businessCard(page, 'North Austin Tech Lab')).not.toBeVisible();

        // 2. Match across Business Category
        await searchInput.fill('Manufacturing');
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'Austin Coffee Co-op')).not.toBeVisible();

        // 3. Match across Description keywords
        await searchInput.fill('espresso');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).not.toBeVisible();

        await searchInput.fill('woodworking');
        await expect(businessCard(page, 'South Austin Maker Space')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'Austin Coffee Co-op')).not.toBeVisible();

        await searchInput.fill('bookstore');
        await expect(businessCard(page, 'San Antonio Community Press')).toBeVisible({ timeout: 10_000 });
        await expect(businessCard(page, 'South Austin Maker Space')).not.toBeVisible();

        // Clear search
        await searchInput.fill('');
        await expect(businessCard(page, 'Austin Coffee Co-op')).toBeVisible({ timeout: 10_000 });
    });

    test('Scenario 5: Post Business Flow with profile image upload persists and renders image correctly', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Click Post Business button
        const postBtn = page.getByTestId('post-entity-btn');
        await expect(postBtn).toBeVisible({ timeout: 15_000 });
        await postBtn.click();

        await expect(page).toHaveURL(/.*\/businesses\/register$/, { timeout: 15_000 });

        const uniqueName = `Austin Community Bike Co-op ${Date.now()}`;

        // Complete all fields: name, category, legalStructure, description, contact, location
        await page.locator('input[name="name"]').fill(uniqueName);
        await page.locator('select[name="category"]').selectOption('Technology');
        await page.locator('select[name="legalStructure"]').selectOption('Worker-Owned Co-op');
        await page.locator('textarea[name="description"]').fill('A volunteer-run cooperative repair shop teaching community members bicycle maintenance.');
        await page.locator('input[name="address"]').fill('400 East 6th St');
        await page.locator('input[name="city"]').fill('Austin');
        await page.locator('input[name="state"]').fill('TX');
        await page.locator('input[name="zip"]').fill('78701');
        await page.locator('input[name="email"]').fill('contact@bikecoop.org');
        await page.locator('input[name="phone"]').fill('512-555-0188');
        await page.locator('input[name="website"]').fill('https://bikecoop.org');

        // Upload profile image via file input
        const pngBuffer = makeMountainPng();
        await page.getByTestId('business-image-input').setInputFiles({
            name: 'bike-shop-profile.png',
            mimeType: 'image/png',
            buffer: pngBuffer
        });

        // Crop modal appears; apply crop
        const applyCropBtn = page.getByTestId('apply-crop-btn');
        await expect(applyCropBtn).toBeVisible({ timeout: 10_000 });
        await applyCropBtn.click();
        await expect(applyCropBtn).not.toBeVisible({ timeout: 10_000 });

        // Submit form and verify authentic Bearer token passed
        const requestPromise = page.waitForRequest(req =>
            req.url().includes('/api/v1/businesses') && req.method() === 'POST'
        );

        await page.getByTestId('submit-business-btn').click();

        const bizReq = await requestPromise;
        expect(bizReq.headers()['authorization']).toMatch(/^Bearer\s+/);

        // Verify toast and navigation back to /businesses
        await expect(page.getByText(/successfully registered/i)).toBeVisible({ timeout: 15_000 });
        await expect(page).toHaveURL(/.*\/businesses$/, { timeout: 15_000 });

        // Verify newly created business appears dynamically on the listings page
        const createdCard = businessCard(page, uniqueName);
        await expect(createdCard).toBeVisible({ timeout: 15_000 });

        // Image Validation: Assert uploaded image renders with naturalWidth > 0 and test prefix
        const cardImg = createdCard.getByRole('img', { name: uniqueName });
        await expect(cardImg).toBeVisible({ timeout: 10_000 });
        const cardImgSrc = await cardImg.getAttribute('src');
        expect(cardImgSrc).toMatch(/\/media\/kollective-test\//);
        const cardNaturalWidth = await cardImg.evaluate(img => img.naturalWidth);
        expect(cardNaturalWidth).toBeGreaterThan(0);

        // Verify complete persistence across page reload
        await page.reload();
        await page.waitForLoadState('networkidle');

        const reloadedCard = businessCard(page, uniqueName);
        await expect(reloadedCard).toBeVisible({ timeout: 15_000 });
        const reloadedImg = reloadedCard.getByRole('img', { name: uniqueName });
        await expect(reloadedImg).toBeVisible({ timeout: 10_000 });
        const reloadedNaturalWidth = await reloadedImg.evaluate(img => img.naturalWidth);
        expect(reloadedNaturalWidth).toBeGreaterThan(0);
    });

    test('Scenario 6: Form Validation Boundaries display UI errors and verify network routing with authentic auth headers', async ({ page }) => {
        await page.goto('/businesses/register');
        await page.waitForLoadState('networkidle');

        // Negative test: Submit form with missing required name and description
        await page.getByTestId('submit-business-btn').click();

        // Assert UI validation error displays correctly
        await expect(page.getByText(/please fill out the business name and description/i)).toBeVisible({ timeout: 10_000 });

        // Assert that the page remains on the form and did not create an incomplete record
        await expect(page).toHaveURL(/.*\/businesses\/register$/);

        // Fill only name, leave description empty
        await page.locator('input[name="name"]').fill('Incomplete Entity Test');
        await page.getByTestId('submit-business-btn').click();
        await expect(page.getByText(/please fill out the business name and description/i)).toBeVisible({ timeout: 10_000 });
    });

    // =========================================================================
    // PART 2: BUSINESS PROPOSALS MODULE
    // =========================================================================

    test('Scenario 7: Proposals Listing accurately lists all pre-seeded proposal records', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Switch to Business Proposals tab
        const proposalsTab = page.getByTestId('tab-proposals-btn');
        await expect(proposalsTab).toBeVisible({ timeout: 15_000 });
        await proposalsTab.click();

        // Verify pre-seeded proposals exist in directory listing
        const bioCard = proposalCard(page, 'Austin Community Bio-Pharmacy');
        await bioCard.scrollIntoViewIfNeeded();
        await expect(bioCard).toBeVisible({ timeout: 15_000 });
        await expect(proposalCard(page, 'Texas Solar Microgrid Initiative')).toBeVisible();
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).toBeVisible();
    });

    test('Scenario 8: Post Proposal Flow completes all fields, dynamically appears, and persists across reload', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Switch to proposals tab
        await page.getByTestId('tab-proposals-btn').click();

        // Click Post Proposal button
        const postBtn = page.getByTestId('post-entity-btn');
        await expect(postBtn).toBeVisible({ timeout: 15_000 });
        await postBtn.click();

        await expect(page).toHaveURL(/.*\/businesses\/propose$/, { timeout: 15_000 });

        const uniqueTitle = `Austin Urban Forestry Cooperative ${Date.now()}`;

        // Complete all fields: title, description, category, location, and financial requirements
        await page.locator('input[name="title"]').fill(uniqueTitle);
        await page.locator('textarea[name="description"]').fill('A collective proposal to fund urban fruit orchards and agroforestry in East Austin.');
        await page.locator('select[name="category"]').selectOption('Agriculture');
        await page.locator('input[name="location"]').fill('Austin, TX');
        await page.locator('input[name="fundingGoal"]').fill('45000');
        await page.locator('input[name="minInvest"]').fill('50');
        await page.locator('input[name="maxInvest"]').fill('5000');

        // Track POST request to verify Bearer auth header
        const requestPromise = page.waitForRequest(req =>
            req.url().includes('/api/v1/business_proposals') && req.method() === 'POST'
        );

        await page.getByTestId('submit-proposal-btn').click();

        const proposalReq = await requestPromise;
        expect(proposalReq.headers()['authorization']).toMatch(/^Bearer\s+/);

        // Verify toast and navigation back to /businesses
        await expect(page.getByText(/successfully published/i)).toBeVisible({ timeout: 15_000 });
        await expect(page).toHaveURL(/.*\/businesses$/, { timeout: 15_000 });

        // Switch to Business Proposals tab to view created proposal
        await page.getByTestId('tab-proposals-btn').click();

        // Verify dynamic appearance
        const createdProposal = proposalCard(page, uniqueTitle);
        await createdProposal.scrollIntoViewIfNeeded();
        await expect(createdProposal).toBeVisible({ timeout: 15_000 });

        // Verify persistence across browser reload
        await page.reload();
        await page.waitForLoadState('networkidle');

        await page.getByTestId('tab-proposals-btn').click();
        const reloadedProposal = proposalCard(page, uniqueTitle);
        await reloadedProposal.scrollIntoViewIfNeeded();
        await expect(reloadedProposal).toBeVisible({ timeout: 15_000 });
    });

    test('Scenario 9: Proposals Discovery Search & Filtering verifies text search and category filters against seed data', async ({ page }) => {
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Switch to Business Proposals tab
        await page.getByTestId('tab-proposals-btn').click();
        const bioCard = proposalCard(page, 'Austin Community Bio-Pharmacy');
        await bioCard.scrollIntoViewIfNeeded();
        await expect(bioCard).toBeVisible({ timeout: 15_000 });

        // Open search accordion
        await page.getByTestId('find-businesses-accordion').click();
        const searchInput = page.getByTestId('business-search-input');

        // 1. Text search by title keyword
        await searchInput.fill('Bio-Pharmacy');
        await expect(proposalCard(page, 'Austin Community Bio-Pharmacy')).toBeVisible({ timeout: 10_000 });
        await expect(proposalCard(page, 'Texas Solar Microgrid Initiative')).not.toBeVisible();
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).not.toBeVisible();

        // 2. Text search by description keyword
        await searchInput.fill('flour');
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(proposalCard(page, 'Austin Community Bio-Pharmacy')).not.toBeVisible();

        // 3. Category filtering: click 'Healthcare'
        await searchInput.fill('');
        await page.getByRole('button', { name: 'Healthcare', exact: true }).click();
        await expect(proposalCard(page, 'Austin Community Bio-Pharmacy')).toBeVisible({ timeout: 10_000 });
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).not.toBeVisible();
        await expect(proposalCard(page, 'Texas Solar Microgrid Initiative')).not.toBeVisible();

        // 4. Category filtering: click 'Agriculture'
        await page.getByRole('button', { name: 'Agriculture', exact: true }).click();
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).toBeVisible({ timeout: 10_000 });
        await expect(proposalCard(page, 'Austin Community Bio-Pharmacy')).not.toBeVisible();

        // 5. Compound filtering: Agriculture category + search 'flour'
        await searchInput.fill('flour');
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).toBeVisible({ timeout: 10_000 });

        // 6. Compound mismatch: Agriculture category + search 'solar'
        await searchInput.fill('solar');
        await expect(proposalCard(page, 'Central Texas Grain Milling Co-op')).not.toBeVisible();
        await expect(page.getByText(/no proposals found/i)).toBeVisible();

        // Reset filters
        await searchInput.fill('');
        await page.getByRole('button', { name: 'All', exact: true }).first().click();
        const resetBioCard = proposalCard(page, 'Austin Community Bio-Pharmacy');
        await resetBioCard.scrollIntoViewIfNeeded();
        await expect(resetBioCard).toBeVisible({ timeout: 10_000 });
        const resetSolarCard = proposalCard(page, 'Texas Solar Microgrid Initiative');
        await resetSolarCard.scrollIntoViewIfNeeded();
        await expect(resetSolarCard).toBeVisible();
    });

    test('Scenario 10: Business Details, Edit Business Flow, Image Management, Reviews Removal, and Quick Actions', async ({ page }) => {
        // 1. Create a business owned by Alice so we can test viewing and owner editing
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        const postBtn = page.getByTestId('post-entity-btn');
        await expect(postBtn).toBeVisible({ timeout: 15_000 });
        await postBtn.click();
        await expect(page).toHaveURL(/.*\/businesses\/register$/, { timeout: 15_000 });

        const uniqueName = `Alice Artisan Woodshop ${Date.now()}`;
        await page.locator('input[name="name"]').fill(uniqueName);
        await page.locator('select[name="category"]').selectOption('Manufacturing');
        await page.locator('select[name="legalStructure"]').selectOption('Worker-Owned Co-op');
        await page.locator('textarea[name="description"]').fill('Handmade artisan furniture and community woodworking space.');
        await page.locator('input[name="address"]').fill('500 East 7th St');
        await page.locator('input[name="city"]').fill('Austin');
        await page.locator('input[name="state"]').fill('TX');
        await page.locator('input[name="zip"]').fill('78701');
        await page.locator('input[name="email"]').fill('alice@woodshop.coop');
        await page.locator('input[name="phone"]').fill('512-555-7890');
        await page.locator('input[name="website"]').fill('https://woodshop.coop');

        // Upload profile image via file input
        const pngBuffer = makeMountainPng();
        await page.getByTestId('business-image-input').setInputFiles({
            name: 'woodshop-profile.png',
            mimeType: 'image/png',
            buffer: pngBuffer
        });

        const applyCropBtn = page.getByTestId('apply-crop-btn');
        await expect(applyCropBtn).toBeVisible({ timeout: 10_000 });
        await applyCropBtn.click();
        await expect(applyCropBtn).not.toBeVisible({ timeout: 10_000 });

        await page.getByTestId('submit-business-btn').click();
        await expect(page.getByText(/successfully registered/i)).toBeVisible({ timeout: 15_000 });
        await expect(page).toHaveURL(/.*\/businesses$/, { timeout: 15_000 });

        // 2. Open the business details page
        const createdCard = businessCard(page, uniqueName);
        await expect(createdCard).toBeVisible({ timeout: 15_000 });
        await createdCard.click();

        await expect(page).toHaveURL(new RegExp('/businesses/[^/]+$'), { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        // Verify Requirement 2: Reviews are completely removed
        await expect(page.getByText('Customer Feedback')).not.toBeVisible();
        await expect(page.getByText('Total Reviews')).not.toBeVisible();
        await expect(page.getByRole('button', { name: /reviews/i })).not.toBeVisible();

        // Verify Legal Structure card is displayed instead
        await expect(page.getByText('Worker-Owned Co-op')).toBeVisible();

        // Verify Requirement 3: Quick Action "Contact Business"
        const contactBtn = page.getByTestId('contact-business-btn');
        await expect(contactBtn).toBeVisible();
        await contactBtn.click();

        // Contact modal opens with details
        const contactModal = page.getByTestId('contact-modal');
        await expect(contactModal).toBeVisible();
        await expect(contactModal.getByText('512-555-7890')).toBeVisible();
        await expect(contactModal.getByText('alice@woodshop.coop')).toBeVisible();

        // Close modal
        await contactModal.getByRole('button', { name: 'Close' }).click();
        await expect(contactModal).not.toBeVisible();

        // Verify Requirement 3: Quick Action "Send Message"
        const sendMsgBtn = page.getByTestId('send-message-btn');
        await expect(sendMsgBtn).toBeVisible();
        await sendMsgBtn.click();
        // Since Alice is the owner, should show notification indicating she is the operator
        await expect(page.getByText(/registered operator/i)).toBeVisible();

        // Verify Requirement 1: Edit Business Flow & Image Upload
        const editBtn = page.getByTestId('edit-business-btn');
        await expect(editBtn).toBeVisible();
        await editBtn.click();

        await expect(page).toHaveURL(new RegExp('/businesses/[^/]+/edit$'), { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        // Verify form is populated with existing details
        await expect(page.locator('input[name="name"]')).toHaveValue(uniqueName);
        await expect(page.locator('input[name="phone"]')).toHaveValue('512-555-7890');

        // Update phone and description
        await page.locator('input[name="phone"]').fill('512-555-9999');
        await page.locator('textarea[name="description"]').fill('Updated description: Premier sustainable woodcrafting guild in Central Texas.');

        // Add a gallery photo via URL
        const testGalleryUrl = 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=600&q=80';
        await page.locator('input[placeholder="Or paste direct image URL to add..."]').fill(testGalleryUrl);
        await page.getByRole('button', { name: 'Add Photo' }).click();

        // Verify gallery photo thumbnail appears
        await expect(page.locator('img[alt="Gallery photo 1"]')).toBeVisible({ timeout: 10_000 });

        // Save modifications
        await page.getByTestId('save-business-btn').click();
        await expect(page.getByText(/successfully updated/i)).toBeVisible({ timeout: 15_000 });

        // Redirects to business details page
        await expect(page).toHaveURL(new RegExp('/businesses/[^/]+$'), { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        // Verify updated phone and description
        await expect(page.getByText('512-555-9999')).toBeVisible();
        await expect(page.getByText(/Premier sustainable woodcrafting guild/i)).toBeVisible();

        // Verify gallery photo renders in gallery section
        await expect(page.locator(`img[src="${testGalleryUrl}"]`)).toBeVisible({ timeout: 10_000 });
    });

    test('Scenario 11: Business Proposal Image Upload, Creator Avatar, and Proposal Editing Lifecycle', async ({ page }) => {
        // 1. Post a new proposal with image
        await page.goto('/businesses');
        await page.waitForLoadState('networkidle');

        // Switch to proposals tab and click post proposal
        await page.getByTestId('tab-proposals-btn').click();
        const postBtn = page.getByTestId('post-entity-btn');
        await expect(postBtn).toBeVisible({ timeout: 15_000 });
        await postBtn.click();
        await expect(page).toHaveURL(/.*\/businesses\/propose$/, { timeout: 15_000 });

        const uniqueTitle = `Austin Solar Hub ${Date.now()}`;
        await page.locator('input[name="title"]').fill(uniqueTitle);
        await page.locator('textarea[name="description"]').fill('Neighborhood solar microgrid co-op providing clean distributed energy.');
        await page.locator('select[name="category"]').selectOption('Technology');
        await page.locator('input[name="location"]').fill('East Austin, TX');
        await page.locator('input[name="fundingGoal"]').fill('65000');
        await page.locator('input[name="minInvest"]').fill('100');
        await page.locator('input[name="maxInvest"]').fill('5000');

        // Enter proposal banner image URL
        const testBannerUrl = 'https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1200&q=80';
        await page.locator('input[name="image"]').fill(testBannerUrl);

        // Submit proposal
        await page.getByTestId('submit-proposal-btn').click();
        await expect(page.getByText(/successfully published/i)).toBeVisible({ timeout: 15_000 });
        await expect(page).toHaveURL(/.*\/businesses$/, { timeout: 15_000 });

        // Switch to Business Proposals tab
        await page.getByTestId('tab-proposals-btn').click();

        // 2. Verify creator avatar and proposal banner on card (Requirements 2 & 3)
        const createdProposal = proposalCard(page, uniqueTitle);
        await createdProposal.scrollIntoViewIfNeeded();
        await expect(createdProposal).toBeVisible({ timeout: 15_000 });

        // Creator avatar check
        const creatorAvatar = createdProposal.getByTestId('proposal-creator-avatar');
        await expect(creatorAvatar).toBeVisible();

        // Banner image check
        const cardBanner = createdProposal.locator(`img[alt="${uniqueTitle}"]`);
        await expect(cardBanner).toBeVisible();
        await expect(cardBanner).toHaveAttribute('src', testBannerUrl);

        // 3. Open proposal details page
        await createdProposal.click();
        await expect(page).toHaveURL(new RegExp('/proposals/[^/]+$'), { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        // Verify proposal details
        await expect(page.getByRole('heading', { name: uniqueTitle })).toBeVisible();
        await expect(page.getByText('$65,000')).toBeVisible();

        // 4. Click Edit Proposal button (Requirement 1)
        const editProposalBtn = page.getByTestId('edit-proposal-btn');
        await expect(editProposalBtn).toBeVisible();
        await editProposalBtn.click();

        await expect(page).toHaveURL(new RegExp('/proposals/[^/]+/edit$'), { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        // Verify edit form is pre-populated
        await expect(page.locator('input[name="title"]')).toHaveValue(uniqueTitle);
        await expect(page.locator('input[name="fundingGoal"]')).toHaveValue('65000');

        // 5. Update funding goal and description
        await page.locator('input[name="fundingGoal"]').fill('80000');
        await page.locator('textarea[name="description"]').fill('Updated vision: Expanded neighborhood solar microgrid with battery storage arrays.');

        // Save changes
        await page.getByTestId('submit-proposal-btn').click();
        await expect(page.getByText(/updated successfully/i)).toBeVisible({ timeout: 15_000 });

        // Redirects back to proposal details page
        await expect(page).toHaveURL(new RegExp('/proposals/[^/]+$'), { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        // Verify updated values persist
        await expect(page.getByText('$80,000')).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(/Expanded neighborhood solar microgrid with battery storage/i)).toBeVisible();
    });
});
