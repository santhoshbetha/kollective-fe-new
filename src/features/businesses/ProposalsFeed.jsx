// src/features/businesses/ProposalsFeed.jsx
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useProposalsQuery } from './useProposalsFeature';
import { BusinessProposalCard } from './BusinessProposalCard';
import { VirtuosoGrid } from 'react-virtuoso';
import { MapPin, Layers, Plus } from 'lucide-react';
import { isItemInScope } from '../../utils/geoUtils';

const ProposalsGridFooter = () => (
    <div className="py-8 text-center border-t border-border font-mono text-[10px] text-text-secondary/30 select-none uppercase tracking-wider">
        Proposal directory loaded
    </div>
);
const proposalsGridComponents = { Footer: ProposalsGridFooter };

// Pulse skeleton loader panel
const ProposalSkeleton = () => (
    <div className="rounded-2xl border border-border bg-card p-5 animate-pulse space-y-5 shadow-none dark:shadow-sm">
        <div className="flex justify-between items-center">
            <div className="w-12 h-12 bg-surface-container rounded-xl" />
            <div className="h-6 bg-surface-container rounded w-16" />
        </div>
        <div className="h-6 bg-surface-container rounded w-2/3" />
        <div className="h-4 bg-surface-container/70 rounded w-full" />
    </div>
);

export function ProposalsFeed({
    searchQuery = '',
    activeCategory = 'All',
    effectiveUserState = '',
    effectiveUserCity = '',
    userCoords = null
}) {
    const { proposals = [], proposalsLoading } = useProposalsQuery();

    const filteredProposals = useMemo(() => {
        if (!proposals) return [];
        const queryLower = searchQuery.toLowerCase().trim();
        const normalizeCat = (cat) => (cat || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const normActive = normalizeCat(activeCategory);

        return proposals.filter((prop) => {
            // Strictly local: same city / local constituencies / 100-mile radius.
            if (!isItemInScope(prop, '100_miles', effectiveUserState, 100, userCoords)) {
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
    }, [proposals, searchQuery, activeCategory, effectiveUserState, userCoords]);

    const localLabel = [effectiveUserCity, effectiveUserState].filter(Boolean).join(', ') || 'your local area';

    const header = (
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-none dark:shadow-sm space-y-4">
            <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary-container/25 bg-primary-container/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-primary-container">
                    <MapPin className="w-3.5 h-3.5" />
                    Local Co-Op Collaboration • {localLabel}
                </div>
                <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    <Layers className="w-3.5 h-3.5" />
                    Community Endorsement Queue
                </div>
                <h2 className="text-xl sm:text-2xl font-serif font-semibold text-foreground tracking-tight">
                    Neighbor-led co-op concepts
                </h2>
                <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                    Back local co-op concepts with one-click endorsements. Proposals unlock assembly review when their quorum is met.
                </p>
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
                <div className="rounded-2xl border border-border bg-card p-10 sm:p-12 text-center shadow-none dark:shadow-sm select-none space-y-4">
                    <FlagEmptyIcon />
                    <p className="font-bold text-foreground text-base">
                        No local proposals found in {localLabel}
                        {searchQuery ? ` matching "${searchQuery}"` : ''}
                    </p>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                        Try clearing the category filter, or start the first co-op conversation in your neighborhood.
                    </p>
                    <Link
                        to="/businesses/propose"
                        data-testid="empty-proposals-cta"
                        className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                    >
                        <Plus className="w-4 h-4" />
                        Draft a Local Co-Op Proposal
                    </Link>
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
                className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 shadow-none dark:shadow-lg space-y-4 text-left select-none animate-in fade-in duration-200"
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
                            <BusinessProposalCard prop={prop} scopeLabel="local" />
                        </div>
                    )}
                />
            </div>
        </div>
    );
}

function FlagEmptyIcon() {
    return (
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-2xl">deck</span>
        </span>
    );
}
