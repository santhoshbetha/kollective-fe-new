// src/features/conversations/hooks/useChatKeyGate.js
import { useCallback, useEffect, useState } from 'react';

export const CHAT_KEY_UPDATED_EVENT = 'kollective:chat-key-updated';
const SESSION_KEY = 'active_session_private_key';

function readStoredKey(userId) {
    if (typeof localStorage === 'undefined') return null;

    const sessionKey = localStorage.getItem(SESSION_KEY);
    if (sessionKey) return sessionKey;

    // Fall back to the per-user key slot so a recovered key unlocks every
    // surface even if the generic session slot was cleared.
    if (userId) {
        const userKey = localStorage.getItem(`user_sk:${userId}`);
        if (userKey) {
            localStorage.setItem(SESSION_KEY, userKey);
            return userKey;
        }
    }

    return null;
}

export function notifyChatKeyUpdated() {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CHAT_KEY_UPDATED_EVENT));
    }
}

/**
 * Reactive E2EE key gate shared by the full inbox and the floating dock.
 * Listens to storage + in-tab custom events so unlocking once unlocks every
 * open chat window immediately.
 */
export function useChatKeyGate(userId) {
    const [privateKey, setPrivateKey] = useState(() => readStoredKey(userId));

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPrivateKey(readStoredKey(userId));

        const sync = () => setPrivateKey(readStoredKey(userId));

        window.addEventListener('storage', sync);
        window.addEventListener(CHAT_KEY_UPDATED_EVENT, sync);
        window.addEventListener('focus', sync);

        return () => {
            window.removeEventListener('storage', sync);
            window.removeEventListener(CHAT_KEY_UPDATED_EVENT, sync);
            window.removeEventListener('focus', sync);
        };
    }, [userId]);

    const unlock = useCallback(
        (rawKey) => {
            if (!rawKey) return;
            localStorage.setItem(SESSION_KEY, rawKey);
            if (userId) localStorage.setItem(`user_sk:${userId}`, rawKey);
            setPrivateKey(rawKey);
            notifyChatKeyUpdated();
        },
        [userId]
    );

    const lock = useCallback(() => {
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(SESSION_KEY);
        }
        setPrivateKey(null);
        notifyChatKeyUpdated();
    }, []);

    return {
        privateKey,
        hasKey: Boolean(privateKey),
        unlock,
        lock,
    };
}
