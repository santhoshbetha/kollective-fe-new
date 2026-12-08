# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: specs\posting.spec.js >> Posting Lifecycle >> composes text, tracks character count, publishes post, and renders on timeline
- Location: specs\posting.spec.js:45:5

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('article, [data-testid="post-card"]').filter({ hasText: 'Decentralized dispatch #1796606728292' }).first()
Expected: visible
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('article, [data-testid="post-card"]').filter({ hasText: 'Decentralized dispatch #1796606728292' }).first() with timeout 15000ms
  - waiting for locator('article, [data-testid="post-card"]').filter({ hasText: 'Decentralized dispatch #1796606728292' }).first()

```

```yaml
- complementary:
  - img "Kollective Logo"
  - text: Kollective
  - navigation:
    - link "home Home":
      - /url: /home
    - link "communities Communities":
      - /url: /communities
    - link "calendar_today Events":
      - /url: /events
    - link "event_available My Schedule":
      - /url: /calendar
    - link "poll Polls":
      - /url: /polls
    - link "explore Explore":
      - /url: /explore
    - link "storefront Local Businesses":
      - /url: /businesses
    - link "newspaper Classifieds":
      - /url: /classifieds
    - link "campaign Organize":
      - /url: /organize
    - link "chat Messages":
      - /url: /messages
    - link "bookmark Bookmarks":
      - /url: /bookmarks
    - link "notifications Notifications":
      - /url: /notifications
    - link "settings Settings":
      - /url: /settings
  - button "add_circle Voice In Compose"
  - text: AL
  - paragraph: alice
  - paragraph: "@alice"
  - button "logout"
- banner:
  - textbox "Search posts, cooperatives, proposals..."
  - 'button "Active posting identity: alice"': AL Acting as alice Personal @alice expand_more
  - button "light_mode"
  - text: notifications event_available settings
- main:
  - tablist "Feed filters":
    - tab "For You" [selected]
    - tab "Following"
    - tab "My Constituency & City"
    - tab "Scholars & Press"
  - paragraph: A civic mix from across your network
  - text: feed
  - heading "No pulses found" [level=3]
  - paragraph: No activity under the "For You" category yet. Be the first to share your voice!
  - complementary:
    - heading "Trending Now" [level=3]
    - text: "info #DigitalRights more_horiz"
    - paragraph: Digital Sovereignty Bill
    - paragraph: 2,450 Pulses • Rising fast
    - text: "#Economics more_horiz"
    - paragraph: National Wage Minimum
    - paragraph: 1,890 Pulses
    - text: "#Technology more_horiz"
    - paragraph: Decentralized Voting
    - paragraph: 1,210 Pulses
    - button "Show more"
    - heading "Suggested Circles" [level=3]
    - paragraph: No suggested circles
    - link "Privacy Policy":
      - /url: /privacy
    - link "Terms of Service":
      - /url: /terms
    - link "Cookies":
      - /url: /home
    - link "More...":
      - /url: /home
    - paragraph: © 2026 Kollective
- region "Notifications alt+T"
- button "Open Tanstack query devtools":
  - img
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import path from 'path';
  3  | import { fileURLToPath } from 'url';
  4  | 
  5  | const __dirname = path.dirname(fileURLToPath(import.meta.url));
  6  | 
  7  | /**
  8  |  * Comprehensive Posting Lifecycle Spec:
  9  |  *  1. Composing text (character limits, hashtag parsing, draft input)
  10 |  *  2. Publishing posts
  11 |  *  3. Verifying timeline rendering (author, handle, content, tags)
  12 |  *  4. Verifying backend persistence across reload and user profile view
  13 |  *
  14 |  * Pre-authenticated as alice.
  15 |  */
  16 | test.use({ storageState: path.resolve(__dirname, '../.auth/alice.json') });
  17 | 
  18 | test.beforeEach(async ({}, testInfo) => {
  19 |     // Run only under the alice project (shared seeded DB, serial execution).
  20 |     if (testInfo.project.name !== 'alice') {
  21 |         test.skip();
  22 |     }
  23 | });
  24 | 
  25 | test.describe('Posting Lifecycle', () => {
  26 |     test('validation: submit button is disabled when composer is empty', async ({ page }) => {
  27 |         await page.goto('/');
  28 |         await page.waitForLoadState('networkidle');
  29 | 
  30 |         // Open composer modal
  31 |         await page.getByRole('button', { name: /voice in/i }).click();
  32 | 
  33 |         const submitBtn = page.getByRole('button', { name: /broadcast/i });
  34 |         await expect(submitBtn).toBeDisabled();
  35 | 
  36 |         // Close composer
  37 |         const closeBtn = page.getByRole('button', { name: /close|cancel|✕/i });
  38 |         if (await closeBtn.isVisible().catch(() => false)) {
  39 |             await closeBtn.click();
  40 |         } else {
  41 |             await page.keyboard.press('Escape');
  42 |         }
  43 |     });
  44 | 
  45 |     test('composes text, tracks character count, publishes post, and renders on timeline', async ({ page }) => {
  46 |         const uniqueText = `Decentralized dispatch #${Date.now()}`;
  47 |         const hashtag = '#GridUpdate';
  48 |         const fullContent = `${uniqueText} ${hashtag}`;
  49 | 
  50 |         await page.goto('/');
  51 |         await page.waitForLoadState('networkidle');
  52 | 
  53 |         // 1. Open composer modal via 'Voice In' button
  54 |         await page.getByRole('button', { name: /voice in/i }).click();
  55 | 
  56 |         const textarea = page.locator('textarea');
  57 |         await expect(textarea).toBeVisible();
  58 | 
  59 |         // 2. Type text and verify character counter reflects input length
  60 |         await textarea.fill(fullContent);
  61 |         const charsLeft = 500 - fullContent.length;
  62 |         await expect(page.getByText(String(charsLeft), { exact: true })).toBeVisible();
  63 | 
  64 |         // 3. Broadcast post
  65 |         const submitBtn = page.getByRole('button', { name: /broadcast/i });
  66 |         await expect(submitBtn).toBeEnabled();
  67 |         await submitBtn.click();
  68 | 
  69 |         // 4. Verify post appears on the home timeline
  70 |         const postCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniqueText }).first();
> 71 |         await expect(postCard).toBeVisible({ timeout: 15_000 });
     |                                ^ Error: expect(locator).toBeVisible() failed
  72 | 
  73 |         // 5. Verify author attribution and handle
  74 |         await expect(postCard.getByText('Alice').first()).toBeVisible();
  75 |         await expect(postCard.getByText('@alice').first()).toBeVisible();
  76 | 
  77 |         // 6. Verify hashtag rendering
  78 |         await expect(postCard.getByText(hashtag).first()).toBeVisible();
  79 | 
  80 |         // 7. Verify persistence across page reload (database persistence verification)
  81 |         await page.reload();
  82 |         await page.waitForLoadState('networkidle');
  83 |         const reloadedCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniqueText }).first();
  84 |         await expect(reloadedCard).toBeVisible();
  85 | 
  86 |         // 8. Verify persistence on profile view
  87 |         await page.goto('/profile/alice');
  88 |         await page.waitForLoadState('networkidle');
  89 |         const profileCard = page.locator('article, [data-testid="post-card"]').filter({ hasText: uniqueText }).first();
  90 |         await expect(profileCard).toBeVisible();
  91 |     });
  92 | });
  93 | 
```