import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { PublicOnlyRoute } from './PublicOnlyRoute';

const authState = vi.hoisted(() => ({
    isAuthenticated: false,
}));

vi.mock('../store/auth/useAuthStore', () => ({
    useAuthStore: (selector) => selector(authState),
}));

const renderAt = (path) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route element={<PublicOnlyRoute />}>
                    <Route path="/login" element={<div>Login Page</div>} />
                    <Route path="/create-account" element={<div>Signup Page</div>} />
                </Route>
                <Route path="/home" element={<div>Home Page</div>} />
            </Routes>
        </MemoryRouter>
    );

describe('PublicOnlyRoute', () => {
    beforeEach(() => {
        authState.isAuthenticated = false;
    });

    it('redirects an authenticated visitor away from /login to /home', () => {
        authState.isAuthenticated = true;

        renderAt('/login');

        expect(screen.getByText('Home Page')).toBeInTheDocument();
        expect(screen.queryByText('Login Page')).toBeNull();
    });

    it('redirects an authenticated visitor away from /create-account to /home', () => {
        authState.isAuthenticated = true;

        renderAt('/create-account');

        expect(screen.getByText('Home Page')).toBeInTheDocument();
        expect(screen.queryByText('Signup Page')).toBeNull();
    });

    it('renders the guest route for logged-out visitors', () => {
        renderAt('/login');

        expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
});
