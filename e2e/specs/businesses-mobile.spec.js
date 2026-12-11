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

test('business card action buttons stay inside the card at 760px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');
    await page.setViewportSize({ width: 760, height: 800 });
    await page.goto('/businesses', { waitUntil: 'domcontentloaded' });

    const card = page.getByTestId('business-card').first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    const cardBox = await card.boundingBox();
    for (const id of ['business-card-contact-btn', 'business-card-message-btn']) {
        const button = card.getByTestId(id);
        await expect(button).toBeVisible();
        const box = await button.boundingBox();
        expect(box.x + box.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
    }
    await expectNoOverflow(page, '/businesses at 760px');
});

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
    const cardBox = await firstCard.boundingBox();
    const messageBtn = firstCard.getByTestId('business-card-message-btn');
    await expect(messageBtn).toBeVisible();
    const messageBox = await messageBtn.boundingBox();
    expect(messageBox.x + messageBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);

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
