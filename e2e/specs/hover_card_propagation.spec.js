import { test, expect } from '@playwright/test';

test.describe('Global User Hover Card Propagation and Deep-Link Scoping Matrix', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    // Authenticate a standard personal session baseline
    await page.goto('/login');
    await page.fill('input[type="email"]', 'writer@kollective-test.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  // =========================================================================
  // TEST 1: ORGANIZE ACTIONS CARD INJECTION
  // =========================================================================
  test('verifies Action Card "Organized by" strings hydrate profile popovers successfully on hover', async ({ page }) => {
    // Seed an action event card into your network mock
    await page.route('**/api/v1/actions*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          actions: [{ id: "act-1", title: "Tenant Union Rally", author: { id: "union-leader-5", name: "Union Organizer" } }]
        })
      });
    });

    await page.goto('/organize'); // Navigate straight to organize timeline feed directory
    const organizerLink = page.locator('text=Organized by').locator('span.cursor-pointer').first();
    await expect(organizerLink).toBeVisible();

    // Trigger hovering action and assert that the Radix portal content overlay panel mounts cleanly
    await organizerLink.hover();
    await expect(page.locator('.bg-surface-container, [class*="HoverCard"]').last()).toBeVisible();
  });

  // =========================================================================
  // TEST 2: BUSINESS PROPOSAL DISCUSSION PARTICIPANTS INJECTION
  // =========================================================================
  test('verifies Proposal Discussion Thread comments load hover cards for active chat participants', async ({ page }) => {
    // Seed a specific proposal thread detail model containing a participant comment
    await page.route('**/api/v1/proposals/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          proposal: { id: "prop-99", title: "Community Tool Library" },
          comments: [{ id: "comment-1", body: "I can donate a drill set!", user: { id: "neighbor-4", name: "Neighbor Bob" } }]
        })
      });
    });

    await page.goto('/proposals/prop-99');
    const commentAuthorTrigger = page.locator('.discussion-session, .comment-row').locator('text=Neighbor Bob');
    await expect(commentAuthorTrigger).toBeVisible();

    // Trigger hover loop
    await commentAuthorTrigger.hover();
    await expect(page.locator('.bg-surface-container, [class*="HoverCard"]').last()).toBeVisible();
  });
});

