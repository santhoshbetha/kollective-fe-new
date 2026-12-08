// src/features/businesses/ProposalsFeed.jsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProposalsQuery } from './useProposalsFeature';
import { BusinessProposalCard } from './BusinessProposalCard';
import { VirtuosoGrid } from 'react-virtuoso';
import { cn } from '../../lib/utils';
import { Plus, Compass, MapPin, Globe2, Layers } from 'lucide-react';
import { isItemInScope } from '../../utils/geoUtils';

const SCOPE_TABS = [
    { id: 'local', label: 'Local', Icon: Compass },
    { id: 'state', label: 'State', Icon: MapPin },
    { id: 'national', label: 'National', Icon: Globe2 },
];

const ProposalsGridFooter = () => (
    <div className="py-8 text-center border-t border-border font-mono text-[10px] text-text-secondary/30 select-none uppercase tracking-wider">
        Proposal directory loaded
    </div>
);
const proposalsGridComponents = { Footer: ProposalsGridFooter };

// Pulse skeleton loader panel
const ProposalSkeleton = () => (
    <div className="rounded-2xl border border-border bg-card p-5 animate-pulse space-y-5 shadow-sm">
        <div className="flex justify-between items-center">
            <div className="w-12 h-12 bg-surface-container rounded-xl" />
            <div className="h-6 bg-surface-container rounded w-16" />
        </div>
        <div className="h-6 bg-surface-container rounded w-2/3" />
        <div className="h-4 bg-surface-container/70 rounded w-full" />
    </div>
);

function scopeFromMode(scopeMode) {
    if (scopeMode === 'state') return 'state';
    if (scopeMode === 'national' || scopeMode === 'all') return 'national';
    return 'local';
}

export function ProposalsFeed({
    searchQuery = '',
    activeCategory = 'All',
    scopeMode = '100_miles',
    effectiveUserState = '',
    userCoords = null
}) {
    const navigate = useNavigate();
    const { proposals = [], proposalsLoading } = useProposalsQuery();
    const [feedScope, setFeedScope] = useState(() => scopeFromMode(scopeMode));

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFeedScope(scopeFromMode(scopeMode));
    }, [scopeMode]);

    const filterScopeMode = feedScope === 'local' ? '100_miles' : feedScope;

    const filteredProposals = useMemo(() => {
        if (!proposals) return [];
        const queryLower = searchQuery.toLowerCase().trim();
        const normalizeCat = (cat) => (cat || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const normActive = normalizeCat(activeCategory);

        return proposals.filter((prop) => {
            if (!isItemInScope(prop, filterScopeMode, effectiveUserState, 100, userCoords)) {
                return false;
            }

            const normProp = normalizeCat(prop.category);
            const matchesCategory = activeCategory === 'All' ||
                normProp === normActive ||
                normProp.includes(normActive) ||
                normActive.includes(normProp);

            const matchesSearch = !queryLower ||
                (prop.title || '').toLowerCase().includes(queryLower) ||
                (prop.description || '').toLowerCase().includes(queryLower) ||
                (prop.location || '').toLowerCase().includes(queryLower) ||
                (prop.city || '').toLowerCase().includes(queryLower) ||
                (prop.category || '').toLowerCase().includes(queryLower);

            return matchesCategory && matchesSearch;
        });
    }, [proposals, searchQuery, activeCategory, filterScopeMode, effectiveUserState, userCoords]);

    const scopeLabel = feedScope === 'local'
        ? 'within 100 miles'
        : feedScope === 'state'
            ? `in ${effectiveUserState || 'your state'}`
            : 'nationally';

    const header = (
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                    <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container font-mono">
                        <Layers className="w-3.5 h-3.5" />
                        Community Endorsement Queue
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-text-primary tracking-tight">
                        Neighbor-led co-op concepts
                    </h2>
                    <p className="text-xs sm:text-sm text-text-secondary max-w-2xl leading-relaxed">
                        Back co-op concepts with one-click endorsements. Proposals unlock assembly review when their quorum is met.
                    </p>
                </div>

                <button
                    type="button"
                    data-testid="submit-business-proposal-btn"
                    onClick={() => navigate('/businesses/propose')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all crimson-glow cursor-pointer shrink-0"
                >
                    <Plus className="w-4 h-4" />
                    Submit Business Proposal
                </button>
            </div>

            <div
                data-testid="proposals-scope-tabs"
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface-container-low p-1.5 w-fit max-w-full"
                role="tablist"
                aria-label="Proposal geographic scope"
            >
                {SCOPE_TABS.map((tab) => {
                    const Icon = tab.Icon;
                    const active = feedScope === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFeedScope(tab.id)}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap',
                                active
                                    ? 'border-primary-container bg-primary-container text-white shadow-sm'
                                    : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-card'
                            )}
                        >
                            <Icon className="w-3.5 h-3.5" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );

    if (proposalsLoading) {
        return (
            <div className="space-y-4 pb-20 select-none">
                {header}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    <ProposalSkeleton />
                    <ProposalSkeleton />
                    <ProposalSkeleton />
                </div>
            </div>
        );
    }

    if (filteredProposals.length === 0) {
        return (
            <div className="space-y-4 pb-20">
                {header}
                <div className="rounded-2xl border border-border bg-card p-12 text-center shadow-sm select-none space-y-3">
                    <FlagEmptyIcon />
                    <p className="font-bold text-text-primary text-base">
                        No proposals found {scopeLabel}
                        {searchQuery ? ` matching "${searchQuery}"` : ''}
                    </p>
                    <p className="text-xs text-text-secondary max-w-md mx-auto">
                        Try another scope, clear the category filter, or draft a new community proposal for your area.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate('/businesses/propose')}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-primary-container px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-white hover:brightness-110 transition-all cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Submit Business Proposal
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-20 relative w-full">
            {header}

            {/* Suggested focus areas & anti-monopoly guidance */}
            <div
                data-testid="anti-monopoly-banner"
                className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 shadow-lg space-y-4 text-left select-none animate-in fade-in duration-200"
            >
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 font-bold text-xs uppercase tracking-wider font-mono">
                    <span className="material-symbols-outlined text-base">lightbulb</span>
                    <span>High-Priority Community Ideas &amp; Anti-Monopoly Focus</span>
                </div>

                <h3 className="text-xl font-black text-amber-800 dark:text-amber-400 tracking-tight font-headline-md">
                    Build Local Alternatives to Corporate Monopolies
                </h3>

                <p className="text-text-secondary text-sm leading-relaxed max-w-3xl">
                    We urge community organizers and neighbors to draft proposals for essential, high-impact everyday services that challenge greedy corporate monopolies:
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 font-sans">
                    <div className="p-4 rounded-xl bg-white/70 dark:bg-white/[0.01] border border-amber-200/60 dark:border-white/5 space-y-2">
                        <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 font-bold text-base">
                            <span className="material-symbols-outlined text-[18px]">local_cafe</span>
                            <h4>Local Coffee &amp; Eateries</h4>
                        </div>
                        <p className="text-xs text-text-secondary leading-relaxed">
                            Propose worker-owned cafes, local diners, and cooperative food halls to outshine and displace
                            existing corporate monopolies with fresh, ethical food networks.
                        </p>
                    </div>

                    <div className="p-4 rounded-xl bg-white/70 dark:bg-white/[0.01] border border-amber-200/60 dark:border-white/5 space-y-2">
                        <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 font-bold text-base">
                            <span className="material-symbols-outlined text-[18px]">medical_services</span>
                            <h4>Low-Cost Medical &amp; Clinics</h4>
                        </div>
                        <p className="text-xs text-text-secondary leading-relaxed">
                            Launch people-pro, low-cost and low-margin neighborhood medical stores, pharmacies, and urgent clinics
                            to beat greedy corporate monopolies.
                        </p>
                    </div>
                </div>
            </div>

            <div className="w-full relative">
                <VirtuosoGrid
                    useWindowScroll
                    overscan={8000}
                    data={filteredProposals}
                    computeItemKey={(_index, prop) => prop?.id || prop?.title}
                    listClassName="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 w-full"
                    itemClassName="h-full flex flex-col"
                    components={proposalsGridComponents}
                    itemContent={(_index, prop) => (
                        <div className="h-full animate-in fade-in duration-150">
                            <BusinessProposalCard prop={prop} scopeLabel={feedScope} />
                        </div>
                    )}
                />
            </div>
        </div>
    );
}

function FlagEmptyIcon() {
    return (
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-container-low text-primary-container">
            <span className="material-symbols-outlined text-2xl">deck</span>
        </span>
    );
}
