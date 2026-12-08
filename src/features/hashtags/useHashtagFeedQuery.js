// src/features/hashtags/useHashtagFeedQuery.js
import { useInfiniteQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

export const HASHTAG_PAGE_SIZE = 20;

export function extractHashtagPagePosts(page) {
    if (Array.isArray(page)) return page;
    return page?.data || page?.posts || page?.entries || [];
}

/**
 * Flattens pages and deduplicates strictly by post id so a refetch or an
 * overlapping cursor can never render the same post twice.
 */
export function flattenHashtagPages(data) {
    const seen = new Set();
    const posts = [];

    for (const page of data?.pages || []) {
        for (const post of extractHashtagPagePosts(page)) {
            const id = post?.id;
            if (id === null || id === undefined) continue;

            const key = String(id);
            if (seen.has(key)) continue;

            seen.add(key);
            posts.push(post);
        }
    }

    return posts;
}

function resolveNextHashtagCursor(lastPage, allPages, lastPageParam) {
    if (!lastPage) return undefined;

    const items = extractHashtagPagePosts(lastPage);
    if (items.length === 0) return undefined;

    const hasMore = lastPage?.has_more ?? lastPage?.hasMore;
    if (hasMore === false) return undefined;

    const rawNext = lastPage?.next_cursor ?? lastPage?.nextCursor ?? null;
    const nextCursor = rawNext === null || rawNext === undefined ? '' : String(rawNext).trim();
    if (!nextCursor) return undefined;

    if (
        lastPageParam !== null &&
        lastPageParam !== undefined &&
        String(lastPageParam).trim() === nextCursor
    ) {
        return undefined;
    }

    if (hasMore !== true && items.length < HASHTAG_PAGE_SIZE) return undefined;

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

export function useHashtagFeedQuery(tag, scope = 'all') {
    return useInfiniteQuery({
        queryKey: ['hashtag-feed', tag, scope],
        enabled: Boolean(tag),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        queryFn: ({ pageParam }) => {
            const params = new URLSearchParams({ limit: String(HASHTAG_PAGE_SIZE) });

            if (scope && scope !== 'all') params.set('scope', scope);
            if (pageParam) params.set('cursor', String(pageParam));

            return apiFetch(
                `/api/v1/hashtags/${encodeURIComponent(tag)}?${params.toString()}`
            );
        },
        initialPageParam: null,
        getNextPageParam: resolveNextHashtagCursor,
    });
}
