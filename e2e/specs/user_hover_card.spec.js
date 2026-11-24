import { test, expect } from '@playwright/test';

test.describe('Radix User Hover Card Async Profile Hydration Suite', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    // Authenticate a standard test session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  test('intercepts open actions to fetch live backend stats and hides follow buttons on self-cards', async ({ page }) => {
    // Seed timeline response containing a target author profile matching the logged-in user (Self-Post)
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "p-hover-99", text: "Hover card test cell", author: { id: "user-1", name: "Editor", handle: "@editor" } }]
        })
      });
    });

    // Mock the backend user profile details endpoint
    await page.route('**/api/v1/accounts/user-1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          bio: "Decentralized organizer node editor.",
          followers_count: 2500,
          following_count: 480,
          website: "kollective.social"
        })
      });
    });

    await page.goto('/home');
    const nameTrigger = page.locator('#post-p-hover-99 h4, span.cursor-pointer:has-text("Editor")');
    await expect(nameTrigger).toBeVisible();

    // 1. TRIGGER HOVER ENTRANCE ACTION
    await nameTrigger.hover();

    // Locate the resulting Radix Portal content container overlay box
    const popoverContent = page.locator('[data-side="bottom"], .bg-surface-container').last();
    await expect(popoverContent).toBeVisible();

    // 2. METADATA DATA LAYER HYDRATION ASSERTIONS
    // Verify text blocks render with the dynamically fetched backend strings instead of static strings
    await expect(popoverContent.locator('text=Decentralized organizer node editor.')).toBeVisible();
    await expect(popoverContent.locator('text=2.5K followers')).toBeVisible();

    // 3. SECURITY HOOK SELF-USER ACTION LOCKOUT CHECK
    // Because the post is authored by the user themselves (user-1), the Follow button must be completely absent from the DOM
    await expect(popoverContent.locator('button:has-text("Follow")')).not.toBeVisible();
    await expect(popoverContent.locator('button:has-text("Following")')).not.toBeVisible();
  });

  test('verifies text layouts are readable and follow buttons persist state changes without resetting', async ({ page }) => {
    // Seed timeline response containing a third-party author
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          posts: [{ id: "p-hover-44", text: "Activist post", author: { id: "activist-44", name: "Activist User", handle: "@activist44" } }]
        })
      });
    });

    // Mock account details endpoint
    await page.route('**/api/v1/accounts/activist-44', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: "activist-44",
          name: "Activist User",
          handle: "@activist44",
          bio: "Grassroots community networker and climate defender.",
          followers_count: 1420,
          following_count: 210,
          website: "activist.eco",
          role: "Organizer",
          following: false
        })
      });
    });

    let followCalled = false;
    await page.route('**/api/v1/accounts/activist-44/follow', async (route) => {
      followCalled = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: "activist-44",
          username: "activist44",
          following: true,
          status: "success"
        })
      });
    });

    await page.goto('/home');
    const nameTrigger = page.locator('#post-p-hover-44 h4, span.cursor-pointer:has-text("Activist User")').first();
    await expect(nameTrigger).toBeVisible();

    await nameTrigger.hover();

    const hoverCardPopover = page.locator('[data-side="bottom"], .bg-surface-container, [class*="HoverCard"]').last();
    await expect(hoverCardPopover).toBeVisible();

    // Verify typography font size is standard and readable (12px or 14px)
    const bioText = hoverCardPopover.locator('text=Grassroots community networker and climate defender.');
    await expect(bioText).toBeVisible();
    await expect(bioText).toHaveCSS('font-size', /12px|14px/);

    const followBtn = hoverCardPopover.locator('button:has-text("Follow")');
    await expect(followBtn).toBeVisible();

    await followBtn.click();

    expect(followCalled).toBe(true);
    await expect(hoverCardPopover.locator('button')).toContainText('Following');

    // Wait 600ms to guarantee state does not snap back or suffer from race conditions
    await page.waitForTimeout(600);
    await expect(hoverCardPopover.locator('button')).toContainText('Following');
  });
});

