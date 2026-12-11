// src/pages/actions/OrganizePage.jsx
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { VirtuosoGrid } from 'react-virtuoso';
import { useOrganizeActionsQuery } from '../../features/organize/useOrganizeFeature';
import { useEventsQuery } from '../../features/events/useEventsFeature';
import { ActionCard } from '../../features/organize/ActionCard';
import { ScheduleWidget } from '../../components/ScheduleWidget';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { ISSUE_CATEGORY_OPTIONS, actionIssueKey } from '../../utils/categoryUtils';
import { buildScopeProfile, matchesUnifiedScope } from '../../utils/scopeTiers';
import { cn } from '@/lib/utils';
import {
    ArrowUpDown,
    Flag,
    Layers,
    Megaphone,
    Plus,
    Sparkles,
    TrendingUp,
} from 'lucide-react';

const ISSUE_FILTERS = [
    { key: 'all', label: 'All Issues' },
    ...ISSUE_CATEGORY_OPTIONS
];

const GEO_TABS = [
    { id: 'all', label: 'All', testId: 'geo-tab-all' },
    { id: 'local', label: 'Local', testId: 'geo-tab-local' },
    { id: 'state', label: 'State', testId: 'geo-tab-state' },
    { id: 'national', label: 'National', testId: 'geo-tab-country' },
];

const OrganizeGridFooter = () => (
    <div className="py-8 text-center border-t border-border font-mono text-[10px] text-text-secondary/30 select-none uppercase tracking-wider mt-4">
        Campaign directory loaded
    </div>
);
const organizeGridComponents = { Footer: OrganizeGridFooter };

function normalizeIssueCategory(action) {
    return actionIssueKey(action);
}

function actionSupporterCount(action) {
    return (
        action?.supporters_count ||
        action?.supportersCount ||
        action?.participants_count ||
        action?.attendeesCount ||
        0
    );
}

function actionGoal(action) {
    return Math.max(1, Number(action?.supporter_goal || action?.supporterGoal || 100));
}

export const OrganizePage = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const user = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);

    const requestedTab = searchParams.get('tab');
    const activeGeo = GEO_TABS.some((tab) => tab.id === requestedTab) ? requestedTab : 'local';
    const setActiveGeo = (nextTab) => {
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set('tab', nextTab);
            return next;
        }, { replace: true });
    };
    const [activeIssue, setActiveIssue] = useState('all');
    const [sortBy, setSortBy] = useState('momentum');
    const [toastMessage, setToastMessage] = useState('');
    const [now] = useState(() => Date.now());

    // Fetch the full published directory once; every scope tab is derived from
    // the same tiering contract used by Discover Events.
    const { organizeActions = [], organizeActionsLoading } = useOrganizeActionsQuery('all');
    const { events = [] } = useEventsQuery();

    const scopeProfile = buildScopeProfile(user, activeAccount);
    const showLocalGate = activeGeo === 'local' && !scopeProfile.hasLocalGeography;
    const showStateGate = activeGeo === 'state' && !scopeProfile.hasState;

    const linkedEventCounts = useMemo(() => {
        const counts = {};

        (events || []).forEach((event) => {
            const campaignId = event?.metadata?.campaign_id || event?.campaign_id;
            if (!campaignId) return;

            const startsAt = event?.start_time ? new Date(event.start_time).getTime() : 0;
            if (startsAt && startsAt < now) return;

            counts[String(campaignId)] = (counts[String(campaignId)] || 0) + 1;
        });

        return counts;
    }, [events, now]);

    const filteredActions = useMemo(() => {
        const list = (organizeActions || []).filter((action) => {
            if (!action) return false;
            if (!matchesUnifiedScope(action, activeGeo, scopeProfile)) return false;
            if (activeIssue === 'all') return true;
            return normalizeIssueCategory(action) === activeIssue;
        });

        return [...list].sort((a, b) => {
            if (sortBy === 'newest') {
                return new Date(b.inserted_at || b.start_time || 0).getTime() - new Date(a.inserted_at || a.start_time || 0).getTime();
            }

            if (sortBy === 'nearing') {
                const aPercent = actionSupporterCount(a) / actionGoal(a);
                const bPercent = actionSupporterCount(b) / actionGoal(b);
                return bPercent - aPercent;
            }

            return actionSupporterCount(b) - actionSupporterCount(a);
        });
    }, [organizeActions, activeIssue, activeGeo, sortBy, scopeProfile]);

    return (
        <div className="max-w-[1280px] mx-auto flex flex-col lg:flex-row gap-10 text-left">
            <div className="flex-1 min-w-0">
                {/* Compact civic header */}
                <div className="border-b border-border pb-5 mb-5">
                    <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
                        <div className="space-y-2">
                            <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container">
                                <Megaphone className="w-3.5 h-3.5" />
                                <span>Grassroots Issue Campaigns</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-foreground tracking-tight">
                                Organize Action
                            </h1>
                            <p className="text-text-secondary text-sm sm:text-base font-medium leading-relaxed max-w-2xl">
                                Start with a demand, build neighbor support, and move it through your local constituencies to state and national coalitions.
                            </p>
                        </div>

                        <button
                            type="button"
                            data-testid="create-action-btn"
                            onClick={() => navigate('/organize/create')}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all crimson-glow cursor-pointer shrink-0"
                        >
                            <Plus className="w-4 h-4" />
                            Start an Issue Campaign
                        </button>
                    </div>

                    {/* Scope tabs */}
                    <div className="mt-4 flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-border bg-card p-1.5 shadow-sm sm:flex-wrap sm:overflow-visible" role="tablist" aria-label="Campaign scope">
                        {GEO_TABS.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={activeGeo === tab.id}
                                data-testid={tab.testId}
                                onClick={() => setActiveGeo(tab.id)}
                                className={cn(
                                    'rounded-xl border px-3.5 py-2 text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 min-h-[40px]',
                                    activeGeo === tab.id
                                        ? 'border-primary-container bg-primary-container text-white shadow-sm'
                                        : 'border-transparent bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-container-low'
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Issue filters + sorting */}
                <div className="rounded-2xl border border-border bg-card p-3 shadow-none dark:shadow-sm mb-5 space-y-3">
                    <div className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-text-secondary shrink-0">
                            <Layers className="w-3.5 h-3.5 text-primary-container" />
                            Issues
                        </span>
                        <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible">
                            {ISSUE_FILTERS.map(({ key, label }) => (
                                <button
                                    key={key}
                                    type="button"
                                    data-testid={`issue-filter-${key}`}
                                    onClick={() => setActiveIssue(key)}
                                    className={cn(
                                        'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer shrink-0 inline-flex items-center min-h-[40px]',
                                        activeIssue === key
                                            ? 'border-primary-container bg-primary-container text-white shadow-sm'
                                            : 'border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40'
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-text-secondary">
                            <Flag className="w-3.5 h-3.5 text-primary-container" />
                            {filteredActions.length} campaigns
                        </span>
                        <div className="flex items-center gap-2">
                            <ArrowUpDown className="w-3.5 h-3.5 text-text-secondary" />
                            <select
                                value={sortBy}
                                onChange={(event) => setSortBy(event.target.value)}
                                aria-label="Sort campaigns"
                                className="rounded-lg border border-border bg-surface-container-low px-2.5 py-1.5 text-[10px] font-bold text-text-primary outline-none focus:border-primary-container cursor-pointer"
                            >
                                <option value="momentum">Most Momentum</option>
                                <option value="newest">Newest</option>
                                <option value="nearing">Nearing Goal</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="w-full pb-20 relative">
                    {organizeActionsLoading ? (
                        <div className="py-12 flex flex-col items-center gap-4 font-mono text-xs text-text-secondary/50 select-none">
                            <div className="w-6 h-6 rounded-full border-2 border-t-primary-container border-border animate-spin" />
                            <p className="uppercase tracking-widest animate-pulse">Loading active campaigns…</p>
                        </div>
                    ) : showStateGate ? (
                        <div className="py-16 text-center bg-card border border-border rounded-2xl p-8 shadow-none dark:shadow-sm select-none space-y-3">
                            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
                                <span className="material-symbols-outlined text-2xl">map</span>
                            </span>
                            <h3 className="font-serif font-semibold text-foreground text-lg">State / Province Not Set</h3>
                            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">
                                Please set your State / Province in Settings to view state-level campaigns.
                            </p>
                            <button
                                type="button"
                                onClick={() => navigate('/settings?tab=index')}
                                className="mt-2 px-6 py-2.5 bg-primary-container text-white font-bold text-sm rounded-xl hover:brightness-110 transition-all cursor-pointer border-none"
                            >
                                Set Your State in Settings
                            </button>
                        </div>
                    ) : showLocalGate ? (
                        <div className="py-16 text-center bg-card border border-border rounded-2xl p-8 shadow-none dark:shadow-sm select-none space-y-3">
                            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
                                <span className="material-symbols-outlined text-2xl">location_off</span>
                            </span>
                            <h3 className="font-serif font-semibold text-foreground text-lg">Street Address / Constituency Not Set</h3>
                            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">
                                Set your street address in Settings to see campaigns in your neighborhood and local constituencies.
                            </p>
                            <button
                                type="button"
                                onClick={() => navigate('/settings?tab=index')}
                                className="mt-2 px-6 py-2.5 bg-primary-container text-white font-bold text-sm rounded-xl hover:brightness-110 transition-all cursor-pointer border-none"
                            >
                                Set Street Address in Settings
                            </button>
                        </div>
                    ) : filteredActions.length === 0 ? (
                        <div className="py-16 text-center bg-card border border-border rounded-2xl p-8 shadow-none dark:shadow-sm select-none space-y-3">
                            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                                <Megaphone className="w-6 h-6" />
                            </span>
                            <h3 className="font-serif font-semibold text-foreground text-lg">No campaigns in this scope yet</h3>
                            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">
                                Start the first issue campaign for your local constituencies or switch scope.
                            </p>
                        </div>
                    ) : (
                        <VirtuosoGrid
                            useWindowScroll
                            overscan={8000}
                            data={filteredActions}
                            computeItemKey={(_index, action) => action?.id || action?.title}
                            listClassName="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 w-full"
                            itemClassName="h-full flex flex-col"
                            components={organizeGridComponents}
                            itemContent={(_index, action) => (
                                <div className="h-full animate-in fade-in duration-150">
                                    <ActionCard
                                        action={action}
                                        setToastMessage={setToastMessage}
                                        linkedEventsCount={linkedEventCounts[String(action?.id)] || 0}
                                    />
                                </div>
                            )}
                        />
                    )}
                </div>
            </div>

            <aside className="w-full lg:w-80 flex flex-col gap-5 shrink-0 lg:sticky lg:top-20 h-fit">
                <section className="rounded-2xl border border-primary-container/20 bg-card p-5 shadow-none dark:shadow-sm space-y-3">
                    <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container">
                        <Sparkles className="w-3.5 h-3.5" />
                        Momentum playbook
                    </div>
                    <h3 className="text-lg font-serif font-semibold text-foreground tracking-tight">
                        Turn a local demand into a civic mandate
                    </h3>
                    <p className="text-xs text-text-secondary leading-relaxed">
                        Set a clear supporter milestone, invite the organizations already working the issue, and schedule a town hall from the campaign workspace.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate('/organize/create')}
                        className="w-full rounded-xl bg-primary-container px-4 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 transition-all cursor-pointer"
                    >
                        Launch a campaign
                    </button>
                </section>

                <section className="rounded-2xl border border-border bg-card p-5 shadow-none dark:shadow-sm space-y-3">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-text-secondary">
                        <TrendingUp className="w-3.5 h-3.5 text-primary-container" />
                        This scope
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-center">
                        <div className="rounded-xl border border-border bg-surface-container-low p-2.5">
                            <p className="text-xl font-black text-text-primary">{filteredActions.length}</p>
                            <p className="text-[9px] font-mono uppercase tracking-wider text-text-secondary">Campaigns</p>
                        </div>
                        <div className="rounded-xl border border-border bg-surface-container-low p-2.5">
                            <p className="text-xl font-black text-text-primary">
                                {filteredActions.reduce((sum, action) => sum + actionSupporterCount(action), 0)}
                            </p>
                            <p className="text-[9px] font-mono uppercase tracking-wider text-text-secondary">Supporters</p>
                        </div>
                    </div>
                </section>

                <ScheduleWidget />
            </aside>

            {toastMessage && (
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-card border border-primary-container/30 px-6 py-3 rounded-xl shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4 duration-200 font-mono text-xs select-none">
                    <span className="material-symbols-outlined text-primary-container text-sm">info</span>
                    <span className="font-bold uppercase tracking-wider">{toastMessage}</span>
                </div>
            )}
        </div>
    );
};
