import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PostCard } from './PostCard';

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

const selfPost = {
    id: 'self-action-bar-1',
    user_id: 'user-1',
    text: 'My own post',
    likes_count: 7,
    replies_count: 3,
    reblogs_count: 2,
    author: { id: 'user-1', name: 'Editor', username: 'editor', handle: '@editor' },
};

describe('PostCard self-post action bar', () => {
    let queryClient;

    beforeEach(() => {
        queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
    });

    it('keeps disabled actions readable instead of fading them out', () => {
        const { container } = render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <PostCard post={selfPost} />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const replyBtn = container.querySelector('.reply-btn');
        expect(replyBtn).toBeDisabled();
        expect(replyBtn).toHaveTextContent('3');

        for (const button of [replyBtn, container.querySelector('.reblog-btn')]) {
            expect(button).toBeDisabled();
            // Disabled by design, but counts must stay legible.
            expect(button.className).not.toMatch(/opacity-(30|40)/);
            expect(button.className).toMatch(/text-text-secondary/);
        }
    });
});
