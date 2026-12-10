import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateEventPage } from '../../pages/events/CreateEventPage';

vi.mock('../../features/events/useEventsFeature', () => ({
    useCreateEvent: vi.fn(() => ({
        mutateAsync: vi.fn().mockResolvedValue({}),
        isPending: false
    })),
    useUpdateEvent: vi.fn(() => ({
        mutateAsync: vi.fn().mockResolvedValue({}),
        isPending: false
    }))
}));

vi.mock('../../store/auth/useAuthStore', () => ({
    useAuthStore: vi.fn((selector) => {
        const state = {
            user: { id: 'usr-alice-1', username: 'alice', memberships: [] },
            activeAccount: { id: 'usr-alice-1', type: 'personal' },
            isAuthenticated: true
        };
        return selector ? selector(state) : state;
    })
}));

describe('CreateEventPage shared event form', () => {
    let queryClient;

    beforeEach(() => {
        queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } }
        });
    });

    const renderPage = () =>
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/events/create']}>
                    <CreateEventPage />
                </MemoryRouter>
            </QueryClientProvider>
        );

    it('renders the create layout with the shared form contract', () => {
        renderPage();

        expect(screen.getByText('Share Your Event')).toBeInTheDocument();
        expect(screen.getByTestId('event-title-input')).toBeInTheDocument();
        expect(screen.getByTestId('event-description-input')).toBeInTheDocument();
        expect(screen.getByTestId('event-location-input')).toBeInTheDocument();
        expect(screen.getByTestId('event-capacity-input')).toBeInTheDocument();
        expect(screen.getByTestId('event-submit-btn')).toBeInTheDocument();
    });

    it('opens the shared preset gallery and updates the live preview', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', { name: 'Templates' }));

        expect(screen.getByText('Event Banner Templates')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Community Gathering/i }));

        expect(screen.queryByText('Event Banner Templates')).not.toBeInTheDocument();
        expect(screen.getByAltText('Event cover preview')).toBeInTheDocument();
    });
});
