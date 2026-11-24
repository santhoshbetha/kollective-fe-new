import { test, expect } from '@playwright/test';

test.describe('Advanced Moderation: Filter Post & Categorized Reporting Suite', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }, testInfo) => {
    if (testInfo.project.name !== 'alice') test.skip();
    // Authenticate as Alice
    await page.goto('/login');
    await page.fill('input[type="email"], input[name="email"]', 'alice@example.com');
    await page.fill('input[type="password"], input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/home', { timeout: 25000 });
  });

  /**
   * -------------------------------------------------------------------------
   * TEST 1: Dynamic "Filter this post" Client-Side Eviction
   * -------------------------------------------------------------------------
   */
  test('verifies that filtering a post instantly suppresses its card layout from the DOM', async ({ page }) => {
    // 1. Seed a target post in the timeline feed
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'unwanted-post-777',
            content: 'Unwanted promotional noise #ad',
            user_id: 'spammer-11',
            author: { id: 'spammer-11', name: 'Spam Bot', username: 'spambot', handle: '@spambot' },
            tags: ['ad'],
            likes: 0,
            replies_count: 0
          }
        ])
      });
    });

    await page.reload();

    const targetCard = page.locator('article, .cascaded-post-row').filter({ hasText: 'Unwanted promotional noise #ad' });
    await expect(targetCard).toBeVisible();

    // 2. Open the More Actions menu and click "Filter this post"
    await targetCard.locator('button[title="More actions"]').click();
    await page.locator('button:has-text("Filter this post")').click();

    // 3. Assert toast confirmation and instant DOM card eviction
    await expect(page.locator('text=This post has been filtered from your timeline.')).toBeVisible();
    await expect(targetCard).toBeHidden();

    // 4. Verify client-side filter persistence in localStorage
    const storedRules = await page.evaluate(() => {
      return JSON.parse(window.localStorage.getItem('kollective_filtered_stream_rules') || '{}');
    });
    expect(storedRules.handles).toContain('@spambot');
  });

  /**
   * -------------------------------------------------------------------------
   * TEST 2: Multi-Stage Categorized Offense Reporting Workflow
   * -------------------------------------------------------------------------
   */
  test('handles multi-stage reporting overlay dialog flows and registers category parameters with the API', async ({ page }) => {
    // 1. Seed a violating post in the timeline feed
    await page.route('**/api/v1/timeline*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'toxic-post-888',
            content: 'Violating community guidelines with targeted harassment.',
            user_id: 'abuser-12',
            author: { id: 'abuser-12', name: 'Abusive Actor', username: 'abuser', handle: '@abuser' },
            likes: 0,
            replies_count: 0
          }
        ])
      });
    });

    await page.reload();

    const targetCard = page.locator('article, .cascaded-post-row').filter({ hasText: 'Violating community guidelines with targeted harassment.' });
    await expect(targetCard).toBeVisible();

    // 2. Intercept the backend report submission endpoint
    let reportApiCalled = false;
    let interceptedPayload = null;

    await page.route('**/api/v1/reports', async (route) => {
      if (route.request().method() === 'POST') {
        reportApiCalled = true;
        interceptedPayload = JSON.parse(route.request().postData() || '{}');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'report-999', action_taken: false })
        });
      } else {
        await route.continue();
      }
    });

    // 3. Open the More Actions menu and trigger Report
    await targetCard.locator('button[title="More actions"]').click();
    await page.locator('button:has-text("Report @abuser")').click();

    // 4. Verify the Reporting Modal or Interactive Workflow mounts
    const reportModal = page.locator('.modal, dialog, [class*="Dialog"], h3:has-text("Report")');
    await expect(reportModal).toBeDefined();
    await expect(reportModal.first()).toBeVisible();

    // Select Category: "Harassment & Bullying"
    const categoryOption = page.locator('label:has-text("Harassment & Bullying"), input[value*="Harassment"]');
    if (await categoryOption.isVisible()) {
      await categoryOption.click();
    }

    // Input supplemental context comment
    const commentBox = page.locator('textarea, [placeholder*="Detail"]');
    if (await commentBox.isVisible()) {
      await commentBox.fill('Repeated personal attacks across multiple threads.');
    }

    // Submit the finalized report
    const submitReportBtn = page.locator('button:has-text("Submit Report"), button[type="submit"]').last();
    if (await submitReportBtn.isVisible()) {
      await submitReportBtn.click();
    }

    // 5. Verify submission completion, toast alert, and post eviction
    await expect(page.locator('text=Report submitted for @abuser.')).toBeVisible();
    await expect(page.locator('text=Thank you. We have received your report and use your feedback to protect this neighborhood.')).toBeVisible();
    await expect(targetCard).toBeHidden();
    expect(reportApiCalled).toBe(true);
    expect(interceptedPayload).toMatchObject({
      account_id: 'abuser-12',
      status_ids: ['toxic-post-888'],
      category: 'Harassment & Bullying',
      comment: 'Repeated personal attacks across multiple threads.'
    });
  });
});
