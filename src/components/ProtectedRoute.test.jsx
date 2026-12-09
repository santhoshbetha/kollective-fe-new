import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

const authState = vi.hoisted(() => ({
    isAuthenticated: false,
    isHydrated: true,
    user: null,
}));

vi.mock('../store/auth/useAuthStore', () => ({
    useAuthStore: (selector) => selector(authState),
}));

const renderAt = (path) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route element={<ProtectedRoute />}>
                    <Route path="/events" element={<div>Events Page</div>} />
                </Route>
                <Route path="/" element={<div>Landing Page</div>} />
            </Routes>
        </MemoryRouter>
    );

describe('ProtectedRoute', () => {
    beforeEach(() => {
        authState.isAuthenticated = false;
        authState.isHydrated = true;
        authState.user = null;
    });

    it('redirects unauthenticated visitors to the home landing page', () => {
        renderAt('/events');

        expect(screen.getByText('Landing Page')).toBeInTheDocument();
        expect(screen.queryByText('Events Page')).toBeNull();
    });

    it('renders the protected route for authenticated users', () => {
        authState.isAuthenticated = true;
        authState.user = { id: 'user-1' };

        renderAt('/events');

        expect(screen.getByText('Events Page')).toBeInTheDocument();
    });

    it('waits for auth hydration before redirecting', () => {
        authState.isHydrated = false;

        const { container } = renderAt('/events');

        expect(screen.queryByText('Events Page')).toBeNull();
        expect(screen.queryByText('Landing Page')).toBeNull();
        expect(container.querySelector('.animate-spin')).not.toBeNull();
    });
});
