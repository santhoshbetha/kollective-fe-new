import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { BusinessCard } from './BusinessCard';
import { LocalBusinessesPage } from '../../pages/businesses/LocalBusinessesPage';

// ── Providers / data mocks ────────────────────────────────────────────────────
const storeState = vi.hoisted(() => ({ userState: 'TX', streetAddress: '', setUserState: vi.fn() }));

vi.mock('../../store/useStore', () => ({
    useStore: (selector) => selector(storeState)
}));

const authState = vi.hoisted(() => ({
    user: { id: 'usr-alice', username: 'alice', state: 'TX', street_address: '100 Congress Ave' },
    activeAccount: { type: 'personal' }
}));

vi.mock('../../store/auth/useAuthStore', () => ({
    useAuthStore: (selector) => selector(authState)
}));

vi.mock('../../components/accounts/UserHoverCard', () => ({
    UserHoverCard: ({ children }) => <div>{children}</div>
}));

vi.mock('./LocalBusinessesFeed', () => ({
    LocalBusinessesFeed: () => <div data-testid="businesses-feed" />
}));

vi.mock('./ProposalsFeed', () => ({
    ProposalsFeed: () => <div data-testid="proposals-feed" />
}));

vi.mock('./useBusinessesFeature', () => ({
    useBusinessesQuery: () => ({ businesses: [] })
}));

vi.mock('./useProposalsFeature', () => ({
    useProposalsQuery: () => ({ proposals: [] })
}));

vi.mock('../../components/modals/PostAdModal', () => ({
    PostAdModal: () => null
}));

const LocationProbe = () => {
    const location = useLocation();
    return <div data-testid="location-probe">{`${location.pathname}${location.search}`}</div>;
};

describe('Business & Proposal Navigation Regressions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('BusinessCard "Contact" action', () => {
        const business = {
            id: 'biz-1',
            name: 'Austin Coffee Co-op',
            description: 'Worker owned coffee roastery.',
            category: 'Food & Beverage',
            owner: { username: 'alice', handle: '@alice' },
            owner_name: 'alice'
        };

        it('opens the shared business contact modal', () => {
            render(
                <MemoryRouter initialEntries={['/businesses']}>
                    <Routes>
                        <Route path="/businesses" element={<BusinessCard biz={business} />} />
                        <Route path="*" element={<LocationProbe />} />
                    </Routes>
                </MemoryRouter>
            );

            fireEvent.click(screen.getByTestId('business-card-contact-btn'));

            expect(screen.getByTestId('contact-modal')).toBeInTheDocument();
            expect(within(screen.getByTestId('contact-modal')).getByText('Austin Coffee Co-op')).toBeInTheDocument();
        });

        it('uses owner_name inside the contact modal when no handle object is present', () => {
            const stringOwnerBusiness = {
                ...business,
                owner: 'coop_operator',
                owner_name: 'coop_operator',
                phone: '512-555-0101'
            };

            render(
                <MemoryRouter initialEntries={['/businesses']}>
                    <Routes>
                        <Route path="/businesses" element={<BusinessCard biz={stringOwnerBusiness} />} />
                        <Route path="*" element={<LocationProbe />} />
                    </Routes>
                </MemoryRouter>
            );

            fireEvent.click(screen.getByTestId('business-card-contact-btn'));

            expect(screen.getByTestId('contact-modal')).toBeInTheDocument();
            expect(within(screen.getByTestId('contact-modal')).getByText('512-555-0101')).toBeInTheDocument();
        });
    });

    describe('LocalBusinessesPage tab restoration', () => {
        const renderPage = (entry) => render(
            <MemoryRouter initialEntries={[entry]}>
                <Routes>
                    <Route path="/businesses" element={<LocalBusinessesPage />} />
                </Routes>
            </MemoryRouter>
        );

        it('pins the Business Proposals pane when router state requests it', () => {
            renderPage({ pathname: '/businesses', state: { returnTab: 'proposals' } });

            expect(screen.getByTestId('tab-proposals-btn')).toHaveAttribute('data-state', 'active');
            expect(screen.getByTestId('tab-businesses-btn')).toHaveAttribute('data-state', 'inactive');
            expect(screen.getByTestId('proposals-feed')).toBeInTheDocument();
        });

        it('defaults to the Businesses pane without return-tab state', () => {
            renderPage('/businesses');

            expect(screen.getByTestId('tab-businesses-btn')).toHaveAttribute('data-state', 'active');
            expect(screen.getByTestId('tab-proposals-btn')).toHaveAttribute('data-state', 'inactive');
            expect(screen.getByTestId('businesses-feed')).toBeInTheDocument();
        });
    });

    describe('local commerce access gate', () => {
        const renderPage = () => render(
            <MemoryRouter initialEntries={['/businesses']}>
                <Routes>
                    <Route path="/businesses" element={<LocalBusinessesPage />} />
                </Routes>
            </MemoryRouter>
        );

        afterEach(() => {
            storeState.userState = 'TX';
            storeState.streetAddress = '';
            authState.user = { ...authState.user, state: 'TX', street_address: '100 Congress Ave' };
        });

        it('hides the directory when the profile street address is missing, even if a stale store address exists', () => {
            storeState.streetAddress = '123 Market St';
            authState.user = { ...authState.user, street_address: '' };

            renderPage();

            expect(screen.getByRole('heading', { name: 'Local Businesses Access Restricted' })).toBeInTheDocument();
            expect(screen.queryByTestId('businesses-feed')).not.toBeInTheDocument();
        });

        it('hides the directory when the profile state is missing, even if the store still says TX', () => {
            storeState.userState = 'TX';
            authState.user = { ...authState.user, state: '' };

            renderPage();

            expect(screen.getByRole('heading', { name: 'Local Businesses Access Restricted' })).toBeInTheDocument();
        });
    });
});
