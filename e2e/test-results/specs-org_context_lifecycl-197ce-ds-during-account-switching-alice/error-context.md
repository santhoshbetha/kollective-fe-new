# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: specs\org_context_lifecycle.spec.js >> Organization Context Lifecycle, Feed & Event Isolation Matrix >> verifies strict feed and event segregation with network race condition guards during account switching
- Location: specs\org_context_lifecycle.spec.js:29:5

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('.timeline')
Expected substring: "My Private Personal Post"
Received string:    "feedNo pulses foundNo activity under the \"For You\" category yet. Be the first to share your voice!"
Timeout: 10000ms

Call log:
  - Expect "toContainText" locator('.timeline') with timeout 10000ms
  - waiting for locator('.timeline')
    23 × locator resolved to <div class="timeline w-full flex flex-col p-4">…</div>
       - unexpected value "feedNo pulses foundNo activity under the "For You" category yet. Be the first to share your voice!"

```

```yaml
- text: feed
- heading "No pulses found" [level=3]
- paragraph: No activity under the "For You" category yet. Be the first to share your voice!
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | import path from 'path';
  3   | import { fileURLToPath } from 'url';
  4   | import { reauthSeededUsers } from './helpers/reauth.js';
  5   | 
  6   | const __dirname = path.dirname(fileURLToPath(import.meta.url));
  7   | 
  8   | const aliceAuth = path.resolve(__dirname, '../.auth/alice.json');
  9   | const bobAuth = path.resolve(__dirname, '../.auth/bob.json');
  10  | 
  11  | test.describe('Organization Context Lifecycle, Feed & Event Isolation Matrix', () => {
  12  | 
  13  |     test.beforeEach(async ({}, testInfo) => {
  14  |         // Run suite once under primary project to isolate multi-context execution
  15  |         if (testInfo.project.name !== 'alice') {
  16  |             test.skip();
  17  |         }
  18  |     });
  19  | 
  20  |     test.afterAll(async ({ browser }, testInfo) => {
  21  |         if (testInfo.project.name === 'alice') {
  22  |             await reauthSeededUsers(browser);
  23  |         }
  24  |     });
  25  | 
  26  |     // =========================================================================
  27  |     // TEST CASE 1: STRICT FEED & EVENT SEGREGATION WITH NETWORK CONCURRENCY GUARD
  28  |     // =========================================================================
  29  |     test('verifies strict feed and event segregation with network race condition guards during account switching', async ({ browser }) => {
  30  |         const context = await browser.newContext({ storageState: aliceAuth });
  31  |         const page = await context.newPage();
  32  | 
  33  |         // 1. Authenticate and verify Personal baseline state
  34  |         // Pre-mock personal feed with private personal post
  35  |         await page.route('**/api/v1/timeline?context=personal*', async (route) => {
  36  |             await route.fulfill({
  37  |                 status: 200,
  38  |                 contentType: 'application/json',
  39  |                 body: JSON.stringify({
  40  |                     posts: [{
  41  |                         id: 'personal-post-1',
  42  |                         text: 'My Private Personal Post',
  43  |                         content: 'My Private Personal Post',
  44  |                         author: { id: 'usr-alice-1', name: 'Alice', username: 'alice' }
  45  |                     }]
  46  |                 })
  47  |             });
  48  |         });
  49  | 
  50  |         await page.goto('/home');
  51  |         await page.waitForLoadState('networkidle');
  52  | 
  53  |         // Assert Personal Feed marker is visible
> 54  |         await expect(page.locator('.timeline')).toContainText('My Private Personal Post');
      |                                                 ^ Error: expect(locator).toContainText(expected) failed
  55  | 
  56  |         // 2. Introduce Network Throttling / Interception to simulate a slow personal endpoint
  57  |         await page.route('**/api/v1/timeline?context=personal*', async (route) => {
  58  |             await new Promise(resolve => setTimeout(resolve, 5000)); // Force 5-second slow latency delay
  59  |             await route.fulfill({
  60  |                 status: 200,
  61  |                 contentType: 'application/json',
  62  |                 body: JSON.stringify({
  63  |                     posts: [{
  64  |                         id: 'personal-post-delayed',
  65  |                         text: 'Delayed Stale Personal Post',
  66  |                         content: 'Delayed Stale Personal Post',
  67  |                         author: { id: 'usr-alice-1', name: 'Alice', username: 'alice' }
  68  |                     }]
  69  |                 })
  70  |             });
  71  |         });
  72  | 
  73  |         // 3. Execute Navbar Switch to Organization immediately while personal request is pending
  74  |         const switchTrigger = page.locator('.navbar-switch-account-tab').first();
  75  |         await expect(switchTrigger).toBeVisible();
  76  |         await switchTrigger.click();
  77  | 
  78  |         const orgOption = page.locator('.account-option:has-text("Metro Tenant Union")').first();
  79  |         await expect(orgOption).toBeVisible();
  80  | 
  81  |         const switchResponsePromise = page.waitForResponse(
  82  |             (response) =>
  83  |                 response.url().includes('/api/v1/session/switch_profile') &&
  84  |                 response.request().method() === 'POST'
  85  |         );
  86  |         await orgOption.click();
  87  |         const switchResponse = await switchResponsePromise;
  88  |         expect(switchResponse.status()).toBe(200);
  89  | 
  90  |         await expect(page.locator('.navbar-profile-name').first()).toContainText('Metro Tenant Union');
  91  | 
  92  |         // Intercept organization timeline to respond instantly
  93  |         await page.route('**/api/v1/timeline?context=organization*', async (route) => {
  94  |             await route.fulfill({
  95  |                 status: 200,
  96  |                 contentType: 'application/json',
  97  |                 body: JSON.stringify({
  98  |                     posts: [{
  99  |                         id: 'org-post-99',
  100 |                         body: 'Chronicle Editorial Feed Item',
  101 |                         text: 'Chronicle Editorial Feed Item',
  102 |                         author: 'Metro Tenant Union'
  103 |                     }]
  104 |                 })
  105 |             });
  106 |         });
  107 | 
  108 |         // 4. CRITICAL RACE CONDITION & TIMELINE ISOLATION ASSERTION
  109 |         await page.goto('/home');
  110 | 
  111 |         // Verify frontend renders the loading spinner during the active context pivot
  112 |         await expect(page.locator('.loading-spinner')).toBeVisible();
  113 | 
  114 |         // Even if the 5-second slow personal request finishes, the UI must ignore it 
  115 |         // and render strictly the organization feed items
  116 |         await expect(page.locator('.timeline')).not.toContainText('My Private Personal Post');
  117 |         await expect(page.locator('.timeline')).toContainText('Chronicle Editorial Feed Item');
  118 | 
  119 |         // 5. CRITICAL EVENT DIRECTORY ISOLATION ASSERTION
  120 |         await page.route('**/events?context=organization*', async (route) => {
  121 |             await route.fulfill({
  122 |                 status: 200,
  123 |                 contentType: 'application/json',
  124 |                 body: JSON.stringify({
  125 |                     data: [
  126 |                         {
  127 |                             id: 'org-event-1',
  128 |                             title: 'Metro Housing Assembly',
  129 |                             description: 'City-wide tenant organizing summit',
  130 |                             category: 'Community & culture',
  131 |                             format: 'In-Person',
  132 |                             organizer: 'Metro Tenant Union',
  133 |                             organization_id: 'org-metro-union'
  134 |                         }
  135 |                     ]
  136 |                 })
  137 |             });
  138 |         });
  139 | 
  140 |         await page.goto('/events');
  141 |         await page.waitForLoadState('networkidle');
  142 | 
  143 |         // Assert personal-only events are completely absent from the event cards
  144 |         await expect(page.locator('.event-card')).not.toContainText('Personal RSVP Event');
  145 |         await expect(page.locator('.event-card')).toContainText('Metro Housing Assembly');
  146 | 
  147 |         // 6. Publish Post & Verify Cross-User Notification Attribution
  148 |         // Clear timeline route mocks so real backend post creation and stream work
  149 |         await page.unroute('**/api/v1/timeline*');
  150 |         await page.unroute('**/events*');
  151 | 
  152 |         await page.goto('/home');
  153 |         await page.waitForLoadState('networkidle');
  154 | 
```