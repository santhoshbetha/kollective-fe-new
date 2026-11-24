import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Mirrors `buildPersonalAccount` from `src/store/auth/useAuthStore.jsx` so a
 * generated context rehydrates exactly like a real UI session.
 */
export function buildPersonalAccount(user) {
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

/**
 * Clones an existing authenticated storage state (origin list, cookies, theme
 * and crypto keys) while swapping in a different session token/user payload.
 *
 * This lets specs drive extra personas (e.g. an out-of-state resident) without
 * mutating the shared `.auth/*.json` fixtures used by every other spec.
 */
export function buildStorageStateFromTemplate(templatePath, { token, user } = {}) {
    const raw = fs.readFileSync(templatePath, 'utf8');
    const storageState = JSON.parse(raw);

    if (!token && !user) return storageState;

    for (const origin of storageState.origins || []) {
        for (const item of origin.localStorage || []) {
            if (item.name === 'auth_token' || item.name === 'user_token' || item.name === 'socket_token') {
                if (token) item.value = token;
            } else if (item.name === 'auth_user' && user) {
                item.value = JSON.stringify(user);
            } else if (item.name === 'kollective-auth-secure-matrix') {
                let parsed = {};
                try {
                    parsed = JSON.parse(item.value);
                } catch {
                    parsed = {};
                }
                parsed.state = parsed.state || {};
                if (token) parsed.state.token = token;
                if (user) {
                    parsed.state.user = user;
                    parsed.state.activeAccount = buildPersonalAccount(user);
                }
                parsed.state.isAuthenticated = true;
                item.value = JSON.stringify(parsed);
            }
        }
    }

    return storageState;
}

export const AUTH_DIR = path.resolve(__dirname, '../../.auth');
