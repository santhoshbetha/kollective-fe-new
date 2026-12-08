// src/pages/SuggestionsPage.jsx
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/auth/useAuthStore';
import { useStore } from '../store/useStore';
import { usePeopleDiscoveryQuery } from '../features/suggestions/useSuggestionsFeature';
import { UserAvatar } from '../components/accounts/UserAvatar';
import { RoleBadge } from '../components/accounts/RoleBadge';
import { normalizeCivicRole } from '../components/accounts/roleBadgeUtils';
import { getLocalJurisdictions, getPeopleLocalFilterLabel, formatJurisdictionLabel } from '../utils/jurisdictionUtils';
import { apiFetch } from '../api/apiClient';
import {
    ArrowLeft,
    Check,
    Loader2,
    MapPin,
    Search,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ROLE_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'scholars', label: 'Scholars' },
    { id: 'journalists', label: 'Journalists & Press' },
    { id: 'activists', label: 'Activists' },
    { id: 'citizens', label: 'Citizens' },
];

function accountRole(account) {
    const role = normalizeCivicRole(account);
    if (role === 'organization') return 'journalists';
    if (role === 'journalist') return 'journalists';
    if (role === 'scholar') return 'scholars';
    if (role === 'activist') return 'activists';
    return 'citizens';
}

export const SuggestionsPage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.user);
    const politicalCountry = useStore((state) => state.politicalCountry);
    const districtFederal = useStore((state) => state.districtFederal);
    const districtStateUpper = useStore((state) => state.districtStateUpper);
    const districtStateLower = useStore((state) => state.districtStateLower);
    const storeCity = useStore((state) => state.userCity);
    const storeState = useStore((state) => state.userState);

    const [roleFilter, setRoleFilter] = useState('all');
    const [cityFilter, setCityFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    const effectiveState = user?.state || user?.origin_state || storeState || '';
    const userCity = user?.city_name || user?.city || storeCity || '';

    const jurisdictionStore = {
        politicalCountry,
        districtFederal,
        districtStateUpper,
        districtStateLower,
        userCity,
        userState: effectiveState,
    };
    const localJurisdictions = getLocalJurisdictions(user, jurisdictionStore);
    const localFilterLabel = getPeopleLocalFilterLabel(user, jurisdictionStore);

    const { data: accounts = [], isPending, isError } = usePeopleDiscoveryQuery({
        state: effectiveState,
        scope: 'local',
        limit: 100,
    });

    const followMutation = useMutation({
        mutationFn: async (accountId) =>
            apiFetch('/api/v1/relationships/toggle', {
                method: 'POST',
                body: JSON.stringify({ target_id: accountId, type: 'follow' }),
            }),
        onSuccess: (_res, accountId) => {
            queryClient.setQueryData(
                ['people', 'discovery', 'local', effectiveState || 'all', 'all', 'all', 100],
                (old) =>
                    Array.isArray(old)
                        ? old.map((account) =>
                              String(account.id) === String(accountId)
                                  ? {
                                        ...account,
                                        following: !account.following,
                                        relationship: {
                                            ...(account.relationship || {}),
                                            following: !account.following,
                                        },
                                    }
                                  : account
                          )
                        : old
            );
            queryClient.invalidateQueries({ queryKey: ['people', 'discovery'] });
            queryClient.invalidateQueries({ queryKey: ['profile'] });
        },
    });

    const cityOptions = useMemo(() => {
        const values = new Set();
        accounts.forEach((account) => {
            const city = account.city_name || account.city;
            if (city) values.add(city);
        });
        return Array.from(values).slice(0, 6);
    }, [accounts]);

    const filteredAccounts = useMemo(() => {
        const query = searchTerm.trim().replace(/^@/, '').toLowerCase();
        const selectedCity = cityFilter === 'my_city' ? userCity : cityFilter;

        return accounts.filter((account) => {
            if (roleFilter !== 'all' && accountRole(account) !== roleFilter) return false;

            if (cityFilter !== 'all') {
                const city = String(account.city_name || account.city || '').toLowerCase();
                if (!city || !city.includes(String(selectedCity || '').toLowerCase())) return false;
            }

            if (!query) return true;

            return (
                String(account.username || '').toLowerCase().includes(query) ||
                String(account.display_name || account.name || '').toLowerCase().includes(query) ||
                String(account.bio || '').toLowerCase().includes(query)
            );
        });
    }, [accounts, roleFilter, cityFilter, userCity, searchTerm]);

    const isFollowing = (account) =>
        Boolean(account.following ?? account.relationship?.following);

    return (
        <div className="max-w-[1280px] mx-auto flex flex-col gap-6 pb-20 w-full animate-in fade-in duration-200">
            {/* Compact civic header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-border pb-5">
                <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container">
                        <Users className="w-3.5 h-3.5" />
                        <span>People Discovery</span>
                        {effectiveState && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 font-bold text-text-secondary">
                                <MapPin className="w-3 h-3" />
                                {effectiveState}
                            </span>
                        )}
                    </div>
                    <h1 className="font-headline-lg text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
                        Neighbors in your local constituencies
                    </h1>
                    <p className="text-sm text-text-secondary max-w-2xl">
                        Scholars, independent journalists, newsrooms, activists, and citizens sharing any of your local districts or city.
                    </p>
                    {localJurisdictions.items.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {localJurisdictions.items.map((item) => (
                                <span
                                    key={item.key}
                                    className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[9px] font-mono font-bold uppercase tracking-wider text-text-secondary"
                                >
                                    <span className="text-primary-container">{item.label}</span>
                                    <span className="text-text-primary normal-case">{item.value}</span>
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3 w-full lg:w-auto">
                    <div className="relative flex-1 lg:w-80">
                        <Search className="w-4 h-4 text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder="Search people or @handle…"
                            className="w-full rounded-xl border border-border bg-card pl-10 pr-9 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/50 outline-none focus:border-primary-container"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"
                                aria-label="Clear search"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="shrink-0 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-bold text-text-secondary hover:text-text-primary hover:border-primary-container/40 transition-all cursor-pointer"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Role + locality chips */}
            <div className="space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1" role="tablist" aria-label="People role filters">
                    {ROLE_FILTERS.map((role) => (
                        <button
                            key={role.id}
                            type="button"
                            role="tab"
                            aria-selected={roleFilter === role.id}
                            onClick={() => setRoleFilter(role.id)}
                            className={cn(
                                'shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer',
                                roleFilter === role.id
                                    ? 'border-primary-container bg-primary-container text-white shadow-sm'
                                    : 'border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40'
                            )}
                        >
                            {role.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
                    <button
                        type="button"
                        onClick={() => setCityFilter('all')}
                        className={cn(
                            'shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer',
                            cityFilter === 'all'
                                ? 'border-border bg-surface-container-high text-text-primary'
                                : 'border-border bg-card text-text-secondary'
                        )}
                    >
                        {localFilterLabel}
                    </button>
                    {userCity && (
                        <button
                            type="button"
                            onClick={() => setCityFilter('my_city')}
                            className={cn(
                                'shrink-0 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer',
                                cityFilter === 'my_city'
                                    ? 'border-primary-container/30 bg-primary-container/10 text-primary-container'
                                    : 'border-border bg-card text-text-secondary'
                            )}
                        >
                            <MapPin className="w-3 h-3" /> My City · {userCity}
                        </button>
                    )}
                    {cityOptions
                        .filter((city) => city.toLowerCase() !== String(userCity).toLowerCase())
                        .map((city) => (
                            <button
                                key={city}
                                type="button"
                                onClick={() => setCityFilter(city)}
                                className={cn(
                                    'shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer',
                                    cityFilter === city
                                        ? 'border-primary-container/30 bg-primary-container/10 text-primary-container'
                                        : 'border-border bg-card text-text-secondary'
                                )}
                            >
                                {city}
                            </button>
                        ))}
                    <span className="ml-auto shrink-0 text-[10px] font-mono text-text-secondary/60">
                        {filteredAccounts.length} people
                    </span>
                </div>
            </div>

            {isPending ? (
                <div className="py-16 flex flex-col items-center gap-3 text-text-secondary">
                    <Loader2 className="w-6 h-6 animate-spin text-primary-container" />
                    <p className="text-xs font-bold uppercase tracking-widest">Loading your local jurisdictions…</p>
                </div>
            ) : isError ? (
                <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-8 text-center text-sm text-rose-400">
                    Could not load people discovery right now.
                </div>
            ) : filteredAccounts.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-12 text-center shadow-sm">
                    <Users className="w-9 h-9 text-text-secondary/40 mx-auto mb-3" />
                    <h3 className="text-lg font-bold text-text-primary">No neighbors match yet</h3>
                    <p className="text-sm text-text-secondary mt-1">
                        Try another role or clear the search to see everyone in your local constituencies.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredAccounts.map((account) => {
                        const handle = String(account.username || account.handle || '').replace(/^@/, '');
                        const following = isFollowing(account);
                        const pending =
                            followMutation.isPending &&
                            String(followMutation.variables) === String(account.id);

                        return (
                            <article
                                key={account.id}
                                className="group flex flex-col rounded-2xl border border-border bg-card p-4 shadow-sm hover:shadow-lg hover:border-primary-container/30 hover:-translate-y-0.5 transition-all cursor-pointer"
                                onClick={() => handle && navigate(`/profile/${handle}`)}
                            >
                                <div className="flex items-start gap-3">
                                    <UserAvatar user={account} className="w-11 h-11 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm font-black text-text-primary truncate group-hover:text-primary-container transition-colors">
                                            {account.display_name || account.name || account.username}
                                        </h3>
                                        <p className="text-[11px] font-mono text-text-secondary truncate">
                                            @{handle || 'member'}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                    <RoleBadge user={account} size="xs" />
                                    {(account.city_name || account.city || account.state || account.district_l1_id) && (
                                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-container-low px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-text-secondary">
                                            <MapPin className="w-3 h-3 text-primary-container" />
                                            {formatJurisdictionLabel(account)}
                                        </span>
                                    )}
                                </div>

                                <p className="mt-3 text-xs text-text-secondary leading-relaxed line-clamp-3 min-h-[3rem]">
                                    {account.bio || 'Civic contributor in your local jurisdictions.'}
                                </p>

                                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                                    <span className="text-[10px] font-mono text-text-secondary/70">
                                        {account.followers_count ?? 0} followers
                                    </span>
                                    <button
                                        type="button"
                                        disabled={pending}
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            if (pending) return;
                                            followMutation.mutate(account.id);
                                        }}
                                        className={cn(
                                            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50',
                                            following
                                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                : 'border-primary-container bg-primary-container text-white hover:brightness-110'
                                        )}
                                    >
                                        {pending ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : following ? (
                                            <Check className="w-3.5 h-3.5" />
                                        ) : (
                                            <UserPlus className="w-3.5 h-3.5" />
                                        )}
                                        <span>{pending ? 'Saving…' : following ? 'Following' : 'Follow'}</span>
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
