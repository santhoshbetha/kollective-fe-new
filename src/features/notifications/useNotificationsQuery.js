// src/features/notifications/useNotificationsQuery.js
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

const NOTIFICATIONS_QUERY_KEY = ['notifications', 'history'];
const NOTIFICATIONS_PAGE_SIZE = 20;

/**
 * Normalizes the many page envelope shapes the API has used over time.
 */
export function extractNotificationItems(page) {
    if (Array.isArray(page)) return page;
    return page?.notifications || page?.data || [];
}

/**
 * Flattens every fetched page and deduplicates strictly by notification id.
 * This guarantees the same row can never render twice, even if a page is
 * refetched or the backend overlaps two cursors.
 */
function flattenNotificationPages(data) {
    const seen = new Set();
    const notifications = [];

    for (const page of data?.pages || []) {
        for (const item of extractNotificationItems(page)) {
            const id = item?.id;
            if (id === null || id === undefined) continue;

            const key = String(id);
            if (seen.has(key)) continue;

            seen.add(key);
            notifications.push(item);
        }
    }

    return notifications;
}

/**
 * Resolves the next cursor, but only when another page is guaranteed to exist.
 * Returning `undefined` stops TanStack Query's infinite scroll permanently.
 */
function resolveNextPageParam(lastPage, allPages, lastPageParam) {
    if (!lastPage) return undefined;

    const items = extractNotificationItems(lastPage);
    if (items.length === 0) return undefined;

    const explicitHasMore = lastPage?.has_more ?? lastPage?.hasMore;
    if (explicitHasMore === false) return undefined;

    const rawNext =
        lastPage?.next_cursor ??
        lastPage?.nextCursor ??
        lastPage?.next_page ??
        lastPage?.nextPageId ??
        null;

    const nextCursor = rawNext === null || rawNext === undefined ? '' : String(rawNext).trim();
    if (!nextCursor) return undefined;

    // A cursor that does not advance would replay the same page forever.
    if (
        lastPageParam !== null &&
        lastPageParam !== undefined &&
        String(lastPageParam).trim() === nextCursor
    ) {
        return undefined;
    }

    // Without an explicit flag, only a full page implies more data exists.
    if (explicitHasMore !== true && items.length < NOTIFICATIONS_PAGE_SIZE) {
        return undefined;
    }

    // Never re-consume a cursor that an earlier page already handed back.
    const previousCursors = new Set(
        (allPages || [])
            .slice(0, -1)
            .map((page) => page?.next_cursor ?? page?.nextCursor)
            .filter(Boolean)
            .map((cursor) => String(cursor).trim())
    );

    if (previousCursors.has(nextCursor)) return undefined;

    return nextCursor;
}

export function useNotificationsQuery() {
    return useInfiniteQuery({
        queryKey: NOTIFICATIONS_QUERY_KEY,
        queryFn: ({ pageParam }) => {
            const params = new URLSearchParams({ limit: String(NOTIFICATIONS_PAGE_SIZE) });
            const cursor = pageParam === null || pageParam === undefined ? '' : String(pageParam).trim();

            if (cursor) params.set('cursor', cursor);

            return apiFetch(`/api/v1/notifications?${params.toString()}`);
        },
        initialPageParam: null,
        getNextPageParam: resolveNextPageParam,
    });
}

export function useNotificationsList() {
    const query = useNotificationsQuery();
    const notifications = flattenNotificationPages(query.data);

    return {
        ...query,
        notifications,
        unreadCount: notifications.filter(
            (item) => item?.is_read === false || item?.read === false || item?.unread
        ).length,
    };
}

/**
 * Marks a single notification as read with an optimistic cache write.
 * Kept beside the list query so NotificationRow can use it without pulling
 * in the legacy feature module (which is partially mocked in unit tests).
 */
export function useMarkNotificationRead() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (notificationId) => {
            if (!notificationId) return { success: false };
            return apiFetch(`/api/v1/notifications/${notificationId}/mark_as_read`, {
                method: 'POST',
            });
        },

        onMutate: async (notificationId) => {
            await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
            const previous = queryClient.getQueryData(NOTIFICATIONS_QUERY_KEY);

            queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, (old) => {
                if (!old?.pages) return old;

                return {
                    ...old,
                    pages: old.pages.map((page) => {
                        if (Array.isArray(page)) {
                            return page.map((item) =>
                                String(item?.id) === String(notificationId)
                                    ? { ...item, is_read: true, read: true, unread: false }
                                    : item
                            );
                        }

                        const list = page?.notifications || page?.data || [];
                        const updated = list.map((item) =>
                            String(item?.id) === String(notificationId)
                                ? { ...item, is_read: true, read: true, unread: false }
                                : item
                        );

                        if (page?.notifications) return { ...page, notifications: updated };
                        if (page?.data) return { ...page, data: updated };
                        return page;
                    }),
                };
            });

            return { previous };
        },

        onError: (_err, _id, context) => {
            if (context?.previous) {
                queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previous);
            }
        },

        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
        },
    });
}

export {
    flattenNotificationPages,
    resolveNextPageParam,
    NOTIFICATIONS_QUERY_KEY,
    NOTIFICATIONS_PAGE_SIZE,
};
