// src/features/notifications/useNotificationsQuery.js
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

const NOTIFICATIONS_QUERY_KEY = ['notifications', 'history'];

function flattenNotificationPages(data) {
    return (
        data?.pages?.flatMap((page) => {
            if (Array.isArray(page)) return page;
            return page?.notifications || page?.data || [];
        }) || []
    );
}

export function useNotificationsQuery() {
    return useInfiniteQuery({
        queryKey: NOTIFICATIONS_QUERY_KEY,
        queryFn: ({ pageParam }) => {
            const baseUrl = '/api/v1/notifications';
            const path = pageParam ? `${baseUrl}?max_id=${encodeURIComponent(pageParam)}` : baseUrl;
            return apiFetch(path);
        },
        initialPageParam: null,
        getNextPageParam: (lastPage) =>
            lastPage?.next_cursor ??
            lastPage?.nextCursor ??
            lastPage?.nextPageId ??
            undefined,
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

export { flattenNotificationPages, NOTIFICATIONS_QUERY_KEY };
