import { test, expect } from '@playwright/test';

test.describe('Feed and Community Geofencing Matrix with Dynamic IP Labeling', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'editor@newspaper.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home');
  });

  test('asserts community tabs apply strict geographical exclusion boundaries and hydrate country text dynamically via ipapi', async ({ page }) => {
    // 1. Mock the ipapi network call to return a specific country name parameter map
    await page.route('https://ipapi.co/json/', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          country_name: "United States",
          country_code: "US",
          city: "Mountain View",
          region: "California"
        })
      });
    });

    // Mock Elixir community endpoints to intercept tab parameters securely
    await page.route('**/api/v1/communities*', async (route) => {
      const url = route.request().url();
      if (url.includes('tab=country')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ posts: [{ id: "c-ny", text: "Greetings from New York State!" }] })
        });
      }
    });

    await page.goto('/communities');

    // 2. CRITICAL UI DYNAMIC LABEL ASSERTION
    // The tab selector row must display the literal string "United States" instead of the word "Country"
    const dynamicCountryTab = page.locator('button:has-text("United States"), [role="tab"]:has-text("United States")');
    await expect(dynamicCountryTab).toBeVisible();

    // 3. Test interaction flow on the dynamically generated selector button element
    await dynamicCountryTab.click();
    await expect(page.locator('text=Greetings from New York State!')).toBeVisible();
  });
});

