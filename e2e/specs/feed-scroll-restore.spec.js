import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    viewport: { width: 1280, height: 1600 }
});

test('browser back from a post does not emit NaN Virtuoso padding warnings', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    const paddingWarnings = [];
    const collect = (message) => {
        const text = message.text();
        if (text.includes('paddingBottom') && text.includes('NaN')) paddingWarnings.push(text);
    };

    page.on('console', (message) => {
        if (message.type() === 'warning' || message.type() === 'error') collect(message);
    });

    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    const firstPost = page.locator('article').first();
    await expect(firstPost).toBeVisible({ timeout: 20_000 });

    // A known position above the viewport exercises the restore path.
    await page.evaluate(() => window.scrollTo(0, 600));
    await firstPost.click();

    await expect(page).toHaveURL(/\/post\//, { timeout: 15_000 });
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
    await expect(page.locator('article').first()).toBeVisible({ timeout: 20_000 });

    expect(paddingWarnings).toEqual([]);
});
