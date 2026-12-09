// src/features/trending/useTrendingQuery.js
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

/**
 * Live, country-scoped trending hashtags.
 *
 * The backend resolves the viewer country from (in order):
 *   1. authenticated user's saved country
 *   2. explicit ?country= param (scope === 'global' sends country=global)
 *   3. Cloudflare CF-IPCountry header
 *   4. global fallback when a country has fewer than 3 active tags
 *
 * @param {{ limit?: number, scope?: 'country' | 'global' }} options
 */
export function useTrendingQuery({ limit = 4, scope = 'country' } = {}) {
    const { data, isPending, isError, error } = useQuery({
        queryKey: ['trending', 'hashtags', limit, scope],
        queryFn: async () => {
            const params = new URLSearchParams({ limit: String(limit) });
            if (scope === 'global') params.set('country', 'global');

            const res = await apiFetch(`/trends/hashtags?${params.toString()}`);
            return res?.data || res;
        },
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
    });

    const trends = Array.isArray(data?.trends) ? data.trends : [];

    return {
        trends,
        scopeCountry: data?.scope_country || null,
        scopeCountryName: data?.scope_country_name || null,
        trendingLoading: isPending,
        trendingError: isError ? error : null,
        // Backwards-compatible aliases for ExploreFeedX and any other consumers.
        trendingTopics: trends.map((trend) => ({
            ...trend,
            hashtag: trend.normalized_tag,
            postsCount: trend.pulses_count,
        })),
    };
}
