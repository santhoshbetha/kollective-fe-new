import { test as setup, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Builds .auth/alice.json and .auth/bob.json (saved login sessions).
 * Run via: the "setup" project (automatic before alice/bob/guest projects).
 */
const PASSWORD = 'Password123!';
const users = [
    { file: path.resolve(__dirname, '.auth/alice.json'), email: 'alice@example.com' },
    { file: path.resolve(__dirname, '.auth/bob.json'), email: 'bob@example.com' },
];

setup('authenticate seeded users', async ({ browser }) => {
    for (const user of users) {
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto('/login');
        await page.locator('#email, input[type="email"]').fill(user.email);
        await page.locator('#password, input[type="password"]').fill(PASSWORD);
        await page.getByRole('button', { name: /log in|sign in/i }).click();
        // Success = redirected away from /login (lands on /home)
        await expect(page).not.toHaveURL(/login/, { timeout: 25_000 });
        await context.storageState({ path: user.file });
        await context.close();
    }
});
