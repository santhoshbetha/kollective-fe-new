import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PostCard } from './PostCard';
import { CascadedPostRow } from './CascadedPostRow';
import { usePostsStore } from '../../store/usePostsStore';

vi.mock('../../api/apiClient', () => ({
    apiFetch: vi.fn(() => Promise.resolve({ success: true })),
}));

vi.mock('../../features/timeline/usePostActions', () => ({
    usePostActions: vi.fn(() => ({
        toggleLike: vi.fn(),
        toggleReblog: vi.fn(),
        toggleBookmark: vi.fn(),
        isActionPending: false,
    })),
}));

vi.mock('../../features/organize/useOrganizeFeature', () => ({
    useRsvpToAction: vi.fn(() => ({ mutate: vi.fn() })),
}));

vi.mock('../../features/bookmarks/useToggleBookmark', () => ({
    useToggleBookmark: vi.fn(() => ({ mutate: vi.fn() })),
}));

const renderPostCard = (post) => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/']}>
                <Routes>
                    <Route path="/" element={<PostCard post={post} />} />
                    <Route path="/post/:id" element={<div>Post Details Page</div>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

const openMenu = async (container) => {
    const trigger = container.querySelector('button[title="More actions"]');
    expect(trigger).not.toBeNull();
    fireEvent.click(trigger);
    await screen.findByText('Expand this post');
};

describe('PostCard more-options menu dismissal', () => {
    const post = {
        id: 'menu-dismiss-post-1',
        text: 'A post whose menu must dismiss without navigating.',
        author: { id: 'author-1', name: 'Alice', handle: '@alice' },
    };

    beforeEach(() => {
        usePostsStore.getState().purgeStoreDataMatrix();
        usePostsStore.getState().importFetchedPosts([post]);
    });

    it('closes the menu and does not navigate when clicking elsewhere on the card', async () => {
        const { container } = renderPostCard(post);
        await openMenu(container);

        const card = container.querySelector('#post-menu-dismiss-post-1');
        expect(card).not.toBeNull();

        fireEvent.mouseDown(card);
        fireEvent.click(card);

        expect(screen.queryByText('Expand this post')).toBeNull();
        expect(screen.queryByText('Post Details Page')).toBeNull();
    });

    it('closes the menu when clicking the transparent backdrop', async () => {
        const { container } = renderPostCard(post);
        await openMenu(container);

        const backdrop = document.querySelector('div.fixed.inset-0.z-40');
        expect(backdrop).not.toBeNull();

        fireEvent.pointerDown(backdrop);
        fireEvent.click(backdrop);

        expect(screen.queryByText('Expand this post')).toBeNull();
        expect(screen.queryByText('Post Details Page')).toBeNull();
    });

    it('closes the menu on Escape', async () => {
        const { container } = renderPostCard(post);
        await openMenu(container);

        fireEvent.keyDown(document, { key: 'Escape' });

        await waitFor(() => {
            expect(screen.queryByText('Expand this post')).toBeNull();
        });
    });

    it('CascadedPostRow: the dismiss click never invokes the row navigation callback', async () => {
        const onClick = vi.fn();
        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const { container } = render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/']}>
                    <CascadedPostRow post={post} depth={1} onClick={onClick} />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const trigger = container.querySelector('button[title="More actions"]');
        expect(trigger).not.toBeNull();
        fireEvent.click(trigger);
        await screen.findByText('Expand this post');

        const row = container.querySelector('.cascaded-post-row');
        expect(row).not.toBeNull();
        fireEvent.mouseDown(row);
        fireEvent.click(row);

        expect(onClick).not.toHaveBeenCalled();
        expect(screen.queryByText('Expand this post')).toBeNull();
    });
});
