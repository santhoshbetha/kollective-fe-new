// src/features/suggestions/useSuggestionsFeature.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

import { useAccountsStore } from '../../store/useAccountsStore';

// 📡 Query: Fetches a list of recommended accounts to follow from the local node registry
export function useSuggestionsQuery() {
    return useQuery({
        queryKey: ['suggestions', 'list'],
        queryFn: async () => {
            return apiFetch('/api/v1/suggestions'); // Returns array of account suggestions
        },
        select: (data) => {
            if (Array.isArray(data)) {
                const accounts = data.map((item) => item.account || item).filter(Boolean);
                if (accounts.length > 0) {
                    useAccountsStore.getState().importFetchedAccounts(accounts);
                }
            }
            return data;
        },
    });
}

// 👥 Constituency People Discovery: auto-loads neighbors without a search click
export function usePeopleDiscoveryQuery({ state, city, role = 'all', scope = 'local', limit = 60 } = {}) {
    return useQuery({
        queryKey: ['people', 'discovery', scope, state || 'all', city || 'all', role, limit],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (scope) params.set('scope', scope);
            if (state) params.set('state', state);
            if (city) params.set('city', city);
            if (role && role !== 'all') params.set('role', role);
            params.set('limit', String(limit));

            const res = await apiFetch(`/api/v1/discovery/people?${params.toString()}`);
            const accounts = res?.accounts || res?.data || [];
            if (Array.isArray(accounts) && accounts.length > 0) {
                useAccountsStore.getState().importFetchedAccounts(accounts);
            }
            return accounts;
        },
        staleTime: 60 * 1000,
    });
}

// 🎛️ Mutation: Dispatches a quick follow command and updates local recommendations array mappings
export function useSuggestionFollowMutation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (accountId) => {
            return apiFetch(`/api/v1/accounts/${accountId}/follow`, { method: 'POST' });
        },
        onSuccess: (_, accountId) => {
            // Optimistic cache cleanup: Remove the newly followed account from suggestions list instantly
            queryClient.setQueryData(['suggestions', 'list'], (oldData) => {
                if (!oldData || !Array.isArray(oldData)) return oldData;
                return oldData.filter((item) => (item.id || item.account?.id) !== accountId);
            });
            queryClient.invalidateQueries({ queryKey: ['profile'] });
        },
    });
}
