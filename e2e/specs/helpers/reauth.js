import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const API_ORIGIN = process.env.VITE_API_ORIGIN || 'http://localhost:4002';

const users = [
    { file: path.resolve(__dirname, '../../.auth/alice.json'), email: 'alice@example.com' },
    { file: path.resolve(__dirname, '../../.auth/bob.json'), email: 'bob@example.com' },
];

/**
 * Mirrors `buildPersonalAccount` from `src/store/auth/useAuthStore.jsx` so the
 * rehydrated `activeAccount` matches what `setSession` would produce.
 */
function buildPersonalAccount(user) {
    if (!user) return null;
    return {
        id: user.id ? String(user.id) : 'personal',
        type: 'personal',
        name: user.name || user.username || 'Personal Account',
        username: user.username || (user.handle ? user.handle.replace('@', '') : 'user'),
        handle: user.handle || (user.username ? `@${user.username}` : '@user'),
        avatar: user.avatar || '/default-avatar.jpg',
        role: user.role || 'citizen',
        badge_type: user.badge_type || 'citizen',
        state: user.state || user.political_location?.state || null,
        state_updated_at: user.state_updated_at || user.political_location?.state_updated_at || null,
    };
}

async function loginViaApi(context, email) {
    const response = await context.request.post(`${API_ORIGIN}/api/users/login`, {
        data: { email, password: 'Password123!' },
    });

    if (!response.ok()) {
        throw new Error(`Re-auth login failed for ${email}: HTTP ${response.status()}`);
    }

    const json = await response.json();
    const token = json.token || json.data?.token;
    const user = json.user || json.data?.user;

    if (!token || !user) {
        throw new Error(`Re-auth login missing token/user for ${email}`);
    }

    return { token, user };
}

/**
 * Re-authenticates the seeded users via the login API and rewrites their
 * pre-authenticated storage states on disk.
 *
 * Some specs switch a user's active profile (personal <-> organization) via
 * POST /api/v1/session/switch_profile, which revokes all of that user's
 * session tokens server-side. The .auth/*.json files still contain the now
 * revoked tokens, so any later spec that loads those storage states would be
 * logged out. Call this in `test.afterAll` for specs that perform profile
 * switching so subsequent specs get fresh tokens.
 *
 * This deliberately bypasses the UI login form (which is unreliable late in a
 * long run) and talks to the backend login API directly.
 */
export async function reauthSeededUsers(browser) {
    const context = await browser.newContext();
    try {
        for (const entry of users) {
            const { token, user } = await loginViaApi(context, entry.email);

            const raw = await fs.promises.readFile(entry.file, 'utf8');
            const storageState = JSON.parse(raw);

            for (const origin of storageState.origins || []) {
                for (const item of origin.localStorage || []) {
                    if (item.name === 'auth_token' || item.name === 'user_token' || item.name === 'socket_token') {
                        item.value = token;
                    } else if (item.name === 'auth_user') {
                        item.value = JSON.stringify(user);
                    } else if (item.name === 'kollective-auth-secure-matrix') {
                        const parsed = JSON.parse(item.value);
                        parsed.state = parsed.state || {};
                        parsed.state.token = token;
                        parsed.state.user = user;
                        parsed.state.isAuthenticated = true;
                        parsed.state.activeAccount = buildPersonalAccount(user);
                        item.value = JSON.stringify(parsed);
                    }
                }
            }

            await fs.promises.writeFile(entry.file, JSON.stringify(storageState, null, 2));
        }
    } finally {
        await context.close();
    }
}
