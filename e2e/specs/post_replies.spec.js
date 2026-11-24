import { test, expect } from '@playwright/test';

test.describe('Threads-Style Reply Chain and Self-Reply Restriction Matrix', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.project.name !== 'alice') {
      test.skip();
    }
  });

  // =========================================================================
  // TEST 1: SELF-REPLY RESTRICTION GUARD
  // =========================================================================
  test('asserts users are blocked from replying to their own posts', async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();

    // 1. Authenticate Alice
    await page.goto('/login');
    await page.fill('input[type="email"]', 'alice@kollective-test.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/home', { timeout: 15000 });

    // 2. Navigate straight into a specific post authored by Alice herself
    await page.goto('/posts/alice-post-123');

    // 3. ASSERT: The reply action button must be securely hidden or disabled
    const replyBtn = page.locator('.reply-btn, button:has-text("Reply")').first();
    await expect(replyBtn).toBeVisible();
    await expect(replyBtn).toBeDisabled();
    await expect(replyBtn).toHaveAttribute('title', /cannot reply to your own/i);

    await context.close();
  });

  // =========================================================================
  // TEST 2: CASCADED THREAD VERIFICATION (MULTI-USER INTERACTION)
  // =========================================================================
  test('verifies multi-user reply generation, structural layout nesting, and thread lines', async ({ browser }) => {
    // Context A: Bob (The Responder)
    const bobContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const bobPage = await bobContext.newPage();

    // Log in as Bob
    await bobPage.goto('/login');
    await bobPage.fill('input[type="email"]', 'bob@kollective-test.com');
    await bobPage.fill('input[type="password"]', 'password123');
    await bobPage.click('button[type="submit"]');
    await bobPage.waitForURL('**/home', { timeout: 15000 });

    // Navigate to Alice's post as Bob
    await bobPage.goto('/posts/alice-post-123');

    // 1. ASSERT: Bob is allowed to reply to Alice's post
    const bobReplyBtn = bobPage.locator('.reply-btn').first();
    await expect(bobReplyBtn).toBeVisible();
    await expect(bobReplyBtn).toBeEnabled();
    await bobReplyBtn.click();

    // 2. COMPOSE AND SUBMIT REPLY
    const composerTextarea = bobPage.locator('.reply-composer-textarea, textarea').first();
    await expect(composerTextarea).toBeVisible();
    await composerTextarea.fill('Excellent analysis! Here is my cascaded response.');

    // Mock backend endpoint to return successful creation payload
    await bobPage.route('**/api/v1/posts/*/replies', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Reply published successfully',
          data: {
            id: 'reply-node-999',
            body: 'Excellent analysis! Here is my cascaded response.',
            user: { name: 'Bob', username: 'bob', handle: '@bob' }
          }
        })
      });
    });

    await bobPage.click('.submit-reply-btn, button:has-text("Publish Reply")');

    // 3. ASSERT VISUAL CASCADING STRUCTURE AND CONNECTING ELEMENTS
    // Verify Bob's reply element successfully renders under the cascaded thread chain
    const replyRow = bobPage.locator('.cascaded-post-row, [class*="CascadedPostRow"]').last();
    await expect(replyRow).toBeVisible();
    await expect(replyRow).toContainText('Excellent analysis!');

    // Verify Bob cannot reply to his own sub-reply
    await expect(replyRow.locator('.reply-btn')).toBeDisabled();
    await expect(replyRow.locator('.reply-btn')).toHaveAttribute('title', /cannot reply to your own/i);

    // Verify the visual Thread Connecting components exist on the screen layout
    await expect(bobPage.locator('.thread-line, .border-l-2').first()).toBeVisible();

    await bobContext.close();
  });
});

