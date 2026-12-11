import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test.use({
    storageState: path.resolve(__dirname, '../.auth/alice.json'),
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true
});

test('390x844 drawer logout is visible without horizontal overflow', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('mobile-menu-btn').click();

    const logout = page.getByTestId('mobile-drawer-logout-btn');
    await expect(logout).toBeVisible({ timeout: 10_000 });
    await logout.scrollIntoViewIfNeeded();
    await expect(logout).toBeInViewport();

    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);
});

test('mobile drawer logout is unobstructed and content clears the bottom nav', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'alice', 'Runs once with the seeded Alice session');

    await page.goto('/settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });

    await page.getByTestId('mobile-menu-btn').click();
    const logout = page.getByTestId('mobile-drawer-logout-btn');
    await expect(logout).toBeVisible({ timeout: 10_000 });
    await logout.scrollIntoViewIfNeeded();

    // The logout button must be the topmost element at its own centre point,
    // i.e. the fixed bottom nav / backdrop must not cover it.
    const box = await logout.boundingBox();
    expect(box).not.toBeNull();
    const isTopmost = await page.evaluate(
        ({ x, y }) => {
            const el = document.elementFromPoint(x, y);
            return Boolean(el && el.closest('[data-testid="mobile-drawer-logout-btn"]'));
        },
        { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    );
    expect(isTopmost).toBe(true);

    // Close the drawer and verify the form's submit button can scroll above the nav.
    await page.getByRole('button', { name: /close/i }).click().catch(async () => {
        await page.mouse.click(360, 120);
    });

    await page.goto('/organize/create', { waitUntil: 'domcontentloaded' });
    const launch = page.getByTestId('next-step-btn');
    await expect(launch).toBeVisible({ timeout: 15_000 });

    const nav = page.locator('nav').last();
    const navBox = await nav.boundingBox();
    await launch.scrollIntoViewIfNeeded();
    const launchBox = await launch.boundingBox();
    expect(navBox).not.toBeNull();
    expect(launchBox).not.toBeNull();
    expect(launchBox.y + launchBox.height).toBeLessThanOrEqual(navBox.y + 1);

    // No horizontal page overflow on narrow screens.
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);

    // Floating messaging dock sits above the bottom navigation.
    const dock = page.getByTestId('messaging-dock');
    if (await dock.count()) {
        const dockBox = await dock.boundingBox();
        if (dockBox) expect(dockBox.y + dockBox.height).toBeLessThanOrEqual(navBox.y + 1);
    }
});
