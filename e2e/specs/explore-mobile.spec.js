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

const assertExploreLayout = async (page) => {
    await page.goto('/explore', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /explore kollective/i })).toBeVisible({ timeout: 20_000 });

    // Header logo keeps its natural aspect ratio (never squeezed by flex).
    const logo = page.locator('header').getByAltText('Kollective Logo').first();
    const logoRatio = await logo.evaluate((img) => {
        const rect = img.getBoundingClientRect();
        return { rendered: rect.width / rect.height, natural: img.naturalWidth / img.naturalHeight };
    });
    expect(Math.abs(logoRatio.rendered - logoRatio.natural)).toBeLessThan(0.12);

    // Search icon clears the placeholder text.
    const searchIcon = page.getByRole('button', { name: /focus explore search/i });
    const input = page.locator('#explore-search-input');
    const iconBox = await searchIcon.boundingBox();
    const inputBox = await input.boundingBox();
    expect(iconBox.x + iconBox.width).toBeLessThan(inputBox.x + 40);

    // Filter tabs scroll horizontally instead of clipping.
    const tabRow = page.getByRole('button', { name: /all highlights/i }).locator('..');
    const tabMetrics = await tabRow.evaluate((el) => ({
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth
    }));
    expect(tabMetrics.scrollWidth).toBeGreaterThan(tabMetrics.clientWidth);

    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);

    // Join Circle fits fully inside its card with a full-width mobile button.
    const card = page.getByTestId('explore-hub-card').filter({ hasText: 'Metro Tenant Union' }).first();
    await expect(card).toBeVisible();
    const join = card.getByRole('button', { name: /join circle/i });
    await expect(join).toBeVisible();
    const cardBox = await card.boundingBox();
    const joinBox = await join.boundingBox();
    expect(joinBox.x).toBeGreaterThanOrEqual(cardBox.x);
    expect(joinBox.x + joinBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
    expect(joinBox.y + joinBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height + 1);
};

test('Explore mobile layout at 360px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');
    await assertExploreLayout(page);
});

test('Explore mobile layout at 390px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');
    await page.setViewportSize({ width: 390, height: 844 });
    await assertExploreLayout(page);
});

test('360px core pages have no horizontal overflow', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    for (const path of ['/polls', '/organize', '/events', '/communities']) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main')).toBeVisible({ timeout: 20_000 });
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(1);

        // Every visible tab must be fully inside the viewport (wrapped, not cut off).
        const tabBoxes = await page.locator('[role="tab"]:visible').evaluateAll((tabs) =>
            tabs.map((tab) => {
                const rect = tab.getBoundingClientRect();
                return { left: rect.left, right: rect.right, text: tab.textContent?.trim() };
            })
        );
        for (const tab of tabBoxes) {
            expect(tab.left, `${path} tab "${tab.text}" clipped on the left`).toBeGreaterThanOrEqual(-1);
            expect(tab.right, `${path} tab "${tab.text}" clipped on the right`).toBeLessThanOrEqual(
                (await page.evaluate(() => window.innerWidth)) + 1
            );
        }

        if (path === '/organize') {
            const other = page.getByTestId('issue-filter-other');
            await expect(other).toBeVisible();
            const box = await other.boundingBox();
            expect(box.x + box.width).toBeLessThanOrEqual(
                (await page.evaluate(() => window.innerWidth)) + 1
            );
        }
    }
});

