// e2e/messages-tabs.spec.js
import { test, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const aliceAuth = path.resolve(__dirname, '.auth/alice.json');

// The deterministic inbox fixture covers all three categories rendered by
// MessagesPage's client-side filter.
const CONVERSATIONS = [
    {
        id: 'conv-direct-alice',
        name: null,
        is_group: false,
        is_request: false,
        status: 'accepted',
        unread_count: 1,
        updated_at: '2026-12-09T12:00:00Z',
        last_message: {
            text: 'Hey, are you free for the civic meetup?',
            content: 'Hey, are you free for the civic meetup?',
        },
        other_user: {
            id: 'user-alice',
            username: 'alice',
            name: 'Alice Citizen',
            display_name: 'Alice Citizen',
            handle: '@alice',
            avatar: '',
            type: 'citizen',
            badge_type: 'citizen',
            isOnline: true,
        },
    },
    {
        id: 'conv-group-austin',
        name: 'Austin Civic Group',
        is_group: true,
        type: 'group',
        is_request: false,
        status: 'accepted',
        unread_count: 0,
        updated_at: '2026-12-09T11:30:00Z',
        last_message: {
            text: 'Agenda for Thursday',
            content: 'Agenda for Thursday',
        },
        other_user: null,
    },
    {
        id: 'conv-request-new',
        is_group: false,
        is_request: true,
        status: 'pending',
        unread_count: 0,
        updated_at: '2026-12-09T11:00:00Z',
        last_message: {
            text: 'Hello, I would like to connect',
            content: 'Hello, I would like to connect',
        },
        other_user: {
            id: 'user-new-citizen',
            username: 'new_citizen',
            name: 'New Citizen',
            display_name: 'New Citizen',
            handle: '@new_citizen',
            avatar: '',
            type: 'citizen',
            badge_type: 'citizen',
        },
    },
];

const MESSAGES_BY_CONVERSATION = {
    'conv-direct-alice': [
        {
            id: 'direct-message-1',
            text: 'Hey, are you free for the civic meetup?',
            content: 'Hey, are you free for the civic meetup?',
            inserted_at: '2026-12-09T12:00:00Z',
            author: { id: 'user-alice', username: 'alice' },
        },
    ],
    'conv-group-austin': [
        {
            id: 'group-message-1',
            text: 'Agenda for Thursday',
            content: 'Agenda for Thursday',
            inserted_at: '2026-12-09T11:30:00Z',
            author: { id: 'user-alice', username: 'alice' },
        },
    ],
    'conv-request-new': [
        {
            id: 'request-message-1',
            text: 'Hello, I would like to connect',
            content: 'Hello, I would like to connect',
            inserted_at: '2026-12-09T11:00:00Z',
            author: { id: 'user-new-citizen', username: 'new_citizen' },
        },
    ],
};

async function mockInbox(page) {
    await page.route('**/api/v1/conversations', async (route) => {
        if (route.request().method() !== 'GET') {
            await route.continue();
            return;
        }
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ data: CONVERSATIONS }),
        });
    });

    await page.route('**/api/v1/conversations/*/messages', async (route) => {
        const url = new URL(route.request().url());
        const conversationId = url.pathname.split('/').slice(-2)[0];
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ data: MESSAGES_BY_CONVERSATION[conversationId] || [] }),
        });
    });

    await page.route('**/api/v1/conversations/*/participants', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ data: [] }),
        });
    });
}

const directItem = (page) => page.locator('h3', { hasText: '@alice' });
const groupItem = (page) => page.locator('h3', { hasText: 'Austin Civic Group' });
const requestItem = (page) => page.locator('h3', { hasText: '@new_citizen' });

test.use({ storageState: aliceAuth });

test.beforeEach(({ page }, testInfo) => {
    void page;
    test.skip(testInfo.project.name !== 'alice', 'This suite runs against the alice project.');
});

test.describe('Messages inbox filter tabs', () => {
    test.beforeEach(async ({ page }) => {
        // Hydrate the shared E2EE gate so the inbox renders instead of the
        // recovery dialog.
        await page.addInitScript(() => {
            localStorage.setItem('active_session_private_key', 'e2e_test_private_key');
        });

        await mockInbox(page);
        await page.goto('/messages');
        await expect(page.getByRole('heading', { name: 'Conversations' })).toBeVisible();
        await expect(directItem(page)).toBeVisible();
    });

    test('All tab shows direct, group, and pending request conversations', async ({ page }) => {
        await expect(directItem(page)).toBeVisible();
        await expect(groupItem(page)).toBeVisible();
        await expect(requestItem(page)).toBeVisible();
    });

    test('Direct tab shows only 1-on-1 conversations', async ({ page }) => {
        await page.getByRole('button', { name: 'Direct', exact: true }).click();

        await expect(directItem(page)).toBeVisible();
        await expect(groupItem(page)).toHaveCount(0);
        await expect(requestItem(page)).toHaveCount(0);
    });

    test('Groups tab shows only group conversations and opens the group roster header', async ({ page }) => {
        await page.getByRole('button', { name: 'Groups', exact: true }).click();

        await expect(groupItem(page)).toBeVisible();
        await expect(directItem(page)).toHaveCount(0);
        await expect(requestItem(page)).toHaveCount(0);

        await groupItem(page).click();
        await expect(page.locator('h2', { hasText: 'Austin Civic Group' })).toBeVisible();
        await expect(page.getByTitle('View Room Roster & Signatures')).toBeVisible();
    });

    test('Requests tab shows only pending message requests', async ({ page }) => {
        await page.getByRole('button', { name: 'Requests', exact: true }).click();

        await expect(requestItem(page)).toBeVisible();
        await expect(directItem(page)).toHaveCount(0);
        await expect(groupItem(page)).toHaveCount(0);

        await requestItem(page).click();
        await expect(page.locator('h2', { hasText: 'New Citizen' })).toBeVisible();

        // The active MessagesPage inbox does not render accept/decline controls;
        // if they are added later, exercise the primary action here.
        const acceptButton = page.getByRole('button', { name: /accept/i });
        if ((await acceptButton.count()) > 0) {
            await acceptButton.first().click();
            await expect(requestItem(page)).toHaveCount(0);
        }
    });

    test('Search combines cleanly with Direct and Groups tabs and clears', async ({ page }) => {
        const search = page.getByPlaceholder('Search conversations...');

        await page.getByRole('button', { name: 'Direct', exact: true }).click();
        await search.fill('alice');
        await expect(directItem(page)).toBeVisible();
        await expect(groupItem(page)).toHaveCount(0);

        await page.getByTitle('Clear search').click();
        await expect(search).toHaveValue('');
        await expect(directItem(page)).toBeVisible();

        await page.getByRole('button', { name: 'Groups', exact: true }).click();
        await search.fill('Austin');
        await expect(groupItem(page)).toBeVisible();
        await expect(directItem(page)).toHaveCount(0);

        await page.getByTitle('Clear search').click();
        await expect(search).toHaveValue('');
        await expect(groupItem(page)).toBeVisible();
    });
});

test.describe('Locked E2EE inbox gate', () => {
    test('shows the encryption setup gate when no private key is present', async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.removeItem('active_session_private_key');
            Object.keys(localStorage)
                .filter((key) => key.startsWith('user_sk:'))
                .forEach((key) => localStorage.removeItem(key));
        });

        await page.route('**/api/v1/auth/recover_key', async (route) => {
            await route.fulfill({
                status: 404,
                contentType: 'application/json',
                body: JSON.stringify({ error: 'No secure encrypted identity backups found' }),
            });
        });

        await page.goto('/messages');
        await expect(page.getByText('Encryption Setup Required')).toBeVisible({ timeout: 20_000 });
        await expect(directItem(page)).toHaveCount(0);
    });
});
