import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from './useAuthStore';
import { useStore } from '../useStore';
import { useTimelineBufferStore } from '../useTimelineBufferStore';
import { apiFetch } from '../../api/apiClient';

export function useLogout() {
    const queryClient = useQueryClient();
    const clearSession = useAuthStore((state) => state.clearSession);
    const clearBuffer = useTimelineBufferStore((state) => state.clearBuffer);
    const setIsLoggingOut = useAuthStore((state) => state.setIsLoggingOut);
    const logoutTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
        };
    }, []);

    const logout = useCallback((onComplete) => {
        setIsLoggingOut(true);

        if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
        logoutTimerRef.current = setTimeout(async () => {
            try {
                await apiFetch('/api/users/logout', { method: 'DELETE' });
            } catch {
                // Silently continue client-side cleanup even if server request fails
            }

            // 1. Clear layout arrays and pending server streams
            clearBuffer();

            // Never let one account's saved location leak into the next session.
            useStore.getState().resetLocationAccess?.();

            // 2. Clear state, which causes useTimelineSocket's cleanup to run and disconnect the socket
            clearSession();

            // 3. Purge disk storage
            localStorage.removeItem('auth_token');
            localStorage.removeItem('user_token');
            localStorage.removeItem('socket_token');
            localStorage.removeItem('auth_user');
            localStorage.removeItem('active_session_private_key');

            // 4. Reset query caches completely
            queryClient.clear();

            setIsLoggingOut(false);
            if (onComplete) onComplete();
        }, 100);
    }, [clearBuffer, clearSession, queryClient, setIsLoggingOut]);

    return logout;
}
