// src/features/notifications/notificationsPagination.test.js
import { describe, it, expect } from 'vitest';
import {
    flattenNotificationPages,
    resolveNextPageParam,
    NOTIFICATIONS_PAGE_SIZE,
} from './useNotificationsQuery';

const makeItem = (id) => ({ id, type: 'reply', preview_text: `notification ${id}` });

const page = (items, extra = {}) => ({
    status: 'success',
    data: items,
    ...extra,
});

describe('notifications infinite-scroll pagination', () => {
    it('deduplicates notifications by id across every page', () => {
        const flattened = flattenNotificationPages({
            pages: [
                page([makeItem('a'), makeItem('b')], { next_cursor: 'b' }),
                page([makeItem('b'), makeItem('c')], { next_cursor: 'c' }),
                page([makeItem('a'), makeItem('c')], { next_cursor: null }),
            ],
        });

        expect(flattened.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    });

    it('stops paginating when the backend says has_more is false', () => {
        const lastPage = page([makeItem('z')], { has_more: false, next_cursor: 'z' });
        expect(resolveNextPageParam(lastPage, [lastPage], 'y')).toBeUndefined();
    });

    it('stops paginating on an empty terminal page', () => {
        const lastPage = page([], { has_more: true, next_cursor: 'z' });
        expect(resolveNextPageParam(lastPage, [lastPage], 'y')).toBeUndefined();
    });

    it('stops when the cursor would not advance', () => {
        const lastPage = page([makeItem('z')], { has_more: true, next_cursor: 'same' });
        expect(resolveNextPageParam(lastPage, [lastPage], 'same')).toBeUndefined();
    });

    it('stops when a short page arrives without an explicit has_more flag', () => {
        const items = Array.from({ length: NOTIFICATIONS_PAGE_SIZE - 1 }, (_, i) =>
            makeItem(`id-${i}`)
        );
        const lastPage = page(items, { next_cursor: 'id-last' });

        expect(resolveNextPageParam(lastPage, [lastPage], null)).toBeUndefined();
    });

    it('never replays a cursor that a previous page already returned', () => {
        const first = page([makeItem('b'), makeItem('a')], { next_cursor: 'a' });
        const second = page([makeItem('a')], { has_more: true, next_cursor: 'a' });

        expect(resolveNextPageParam(second, [first, second], 'b')).toBeUndefined();
    });

    it('returns the next cursor while another full page exists', () => {
        const items = Array.from({ length: NOTIFICATIONS_PAGE_SIZE }, (_, i) =>
            makeItem(`id-${i}`)
        );
        const lastPage = page(items, { has_more: true, next_cursor: 'id-19' });

        expect(resolveNextPageParam(lastPage, [lastPage], null)).toBe('id-19');
    });
});
