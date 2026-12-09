// components/ProtectedRoute.jsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/auth/useAuthStore';

/**
 * Authenticated route guard.
 *
 * - Waits for the persisted auth session to hydrate before deciding, so a
 *   valid logged-in page reload is never falsely redirected.
 * - Redirects unauthenticated visitors to the public Home/Landing page (`/`).
 */
export function ProtectedRoute() {
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const isHydrated = useAuthStore((state) => state.isHydrated);
    const user = useAuthStore((state) => state.user);

    if (!isHydrated) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface">
                <div className="w-8 h-8 rounded-full border-2 border-primary-container border-t-transparent animate-spin" />
            </div>
        );
    }

    if (!isAuthenticated || !user) {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}
