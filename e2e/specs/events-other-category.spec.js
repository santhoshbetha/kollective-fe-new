import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    viewport: { width: 1280, height: 1800 }
});

test('scope tabs partition events with the unified local/state/national rules', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    const card = (title) => page.locator('article').filter({ hasText: title }).first();

    await page.goto('/events', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /discover events/i })).toBeVisible({ timeout: 15_000 });

    // Local → Austin events only
    await page.getByRole('tab', { name: 'Local' }).click();
    await expect(card('Emergency Housing Protest')).toBeVisible({ timeout: 15_000 });
    await expect(card('Clean Energy Jobs Rally')).not.toBeVisible();

    // State → rest of Texas (Local excluded)
    await page.getByRole('tab', { name: /^State/ }).click();
    await expect(card('Clean Energy Jobs Rally')).toBeVisible({ timeout: 15_000 });
    await expect(card('Emergency Housing Protest')).not.toBeVisible();

    // National → other states, excluding the viewer's own state
    await page.getByRole('tab', { name: 'National' }).click();
    await expect(card('Pacific Climate Action Protest')).toBeVisible({ timeout: 15_000 });
    await expect(card('Emergency Housing Protest')).not.toBeVisible();
    await expect(card('Clean Energy Jobs Rally')).not.toBeVisible();
});

test('citizens create Other-categorized events and filter them by the Other pill', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    const stamp = Date.now();
    const title = `Neighborhood Swap Meet ${stamp}`;
    const customCategory = `Swap Meet ${stamp}`;

    await page.goto('/events/create', { waitUntil: 'domcontentloaded' });

    // Citizens must not see the National targeting option.
    await expect(page.getByTestId('event-scope-local')).toBeVisible();
    await expect(page.getByTestId('event-scope-national')).toHaveCount(0);
    await expect(page.getByTestId('event-citizen-targeting-note')).toBeVisible();

    await page.getByTestId('event-title-input').fill(title);
    await page.getByTestId('event-description-input').fill('Trade, repair, and recycle with neighbors.');

    // Choose the hybrid Other category and its required custom label.
    await page.getByTestId('category-trigger').click();
    const categoryPopover = page.locator('[role="dialog"]').last();
    await categoryPopover.getByRole('button', { name: 'Other', exact: true }).click();
    await expect(page.getByTestId('custom-event-category-input')).toBeVisible();
    await page.getByTestId('custom-event-category-input').fill(customCategory);

    // Pick a future date in the current month (end of month to stay ahead).
    await page.getByTestId('start-date-trigger').click();
    let datePopover = page.locator('[role="dialog"]').last();
    const dayButton = datePopover.locator('button').filter({ hasText: /^28$/ }).first();
    await dayButton.click();

    await page.getByTestId('start-time-trigger').click();
    await page.locator('[role="dialog"]').last().getByRole('button', { name: '9:00 AM', exact: true }).click();

    await page.getByTestId('end-date-trigger').click();
    datePopover = page.locator('[role="dialog"]').last();
    await datePopover.locator('button').filter({ hasText: /^28$/ }).first().click();

    await page.getByTestId('end-time-trigger').click();
    await page.locator('[role="dialog"]').last().getByRole('button', { name: '5:00 PM', exact: true }).click();

    await page.getByTestId('event-location-input').fill('800 Congress Ave, Austin, TX 78701');

    await page.getByTestId('event-submit-btn').click();
    await expect(page.getByText('Event successfully launched!')).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/events(\?|$)/, { timeout: 15_000 });

    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 15_000 });

    // Custom label is rendered and the default geometric banner replaces an image.
    await expect(card.getByText(customCategory).first()).toBeVisible();
    await expect(card.locator('img')).toHaveCount(0);

    // The Other pill filters the new custom-categorized event.
    await page.getByTestId('find-events-accordion').click();
    await page.getByTestId('event-category-other').click();
    await expect(card).toBeVisible({ timeout: 15_000 });
});
