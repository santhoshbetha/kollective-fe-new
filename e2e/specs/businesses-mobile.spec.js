import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true
});

const expectNoOverflow = async (page, label) => {
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow, `${label} overflows horizontally`).toBeLessThanOrEqual(1);
};

test('business directory, details, and forms are mobile safe', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    const collectedWarnings = [];
    page.on('console', (message) => {
        if (message.type() === 'warning' && message.text().includes('paddingBottom')) {
            collectedWarnings.push(message.text());
        }
    });

    await page.goto('/businesses', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('business-card').first()).toBeVisible({ timeout: 20_000 });
    await expectNoOverflow(page, '/businesses');

    // Contact opens the shared contact modal from the card.
    const firstCard = page.getByTestId('business-card').first();
    await firstCard.getByTestId('business-card-contact-btn').click();
    await expect(page.getByTestId('contact-modal')).toBeVisible();
    await page.getByRole('button', { name: /close contact information/i }).click();
    await expect(page.getByTestId('contact-modal')).toHaveCount(0);

    // Details page keeps header/actions inside the viewport.
    const detailHref = await firstCard.getAttribute('data-href').catch(() => null);
    if (detailHref) {
        await page.goto(detailHref, { waitUntil: 'domcontentloaded' });
    } else {
        await firstCard.click();
        await expect(page).toHaveURL(/\/businesses\/.+/);
    }
    await expectNoOverflow(page, 'business details');
    await expect(page.getByTestId('contact-business-btn')).toBeVisible();
    await expect(page.getByTestId('send-message-btn')).toBeVisible();
    await page.getByTestId('contact-business-btn').click();
    await expect(page.getByTestId('contact-modal').or(page.locator('[role="dialog"]')).first()).toBeVisible();

    // Registration form: stacked layout + cover fallback.
    await page.goto('/businesses/register', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /register a business/i })).toBeVisible();
    await expect(page.getByTestId('business-cover-fallback')).toBeVisible();
    await expectNoOverflow(page, 'register business');

    // Proposal form: stacked layout + proposal cover fallback.
    await page.goto('/businesses/propose', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /propose a community business/i })).toBeVisible();
    await expect(page.getByTestId('proposal-cover-fallback')).toBeVisible();
    await expectNoOverflow(page, 'propose business');

    expect(collectedWarnings).toEqual([]);
});
