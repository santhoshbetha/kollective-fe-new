// src/pages/TrendingPage.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Globe2, Hash, Loader2, MapPin, TrendingUp } from 'lucide-react';
import { useTrendingQuery } from '../features/trending/useTrendingQuery';
import { cn } from '../lib/utils';

const SCOPES = [
    { id: 'country', label: 'My Country', icon: MapPin },
    { id: 'global', label: 'Global', icon: Globe2 },
];

const formatScope = (scope, scopeCountry, scopeCountryName) => {
    if (scope === 'global' || !scopeCountry || scopeCountry === 'GLOBAL') return 'Worldwide';
    return `in ${scopeCountryName || scopeCountry}`;
};

export function TrendingPage() {
    const [scope, setScope] = useState('country');
    const {
        trends = [],
        scopeCountry,
        scopeCountryName,
        trendingLoading,
        trendingError,
    } = useTrendingQuery({ limit: 30, scope });

    const scopeText = formatScope(scope, scopeCountry, scopeCountryName);

    return (
        <div className="w-full max-w-[1280px] mx-auto px-4 md:px-0 flex flex-col lg:flex-row gap-12 pb-20 animate-in fade-in duration-200">
            <div className="flex-1 min-w-0 flex flex-col gap-5 max-w-3xl">
                {/* Editorial header card */}
                <section className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-none dark:shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary">
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span>Civic Trends</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-semibold text-muted-foreground">
                            <Globe2 className="w-3.5 h-3.5" />
                            <span>{scopeText}</span>
                        </span>
                    </div>

                    <div className="space-y-2">
                        <h1 className="font-serif font-bold tracking-tight text-foreground text-3xl sm:text-4xl">
                            Trending Now
                        </h1>
                        <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
                            Ranked by recent pulses and distinct voices. A single account posting repeatedly
                            cannot hijack a trend — broad participation wins.
                        </p>
                    </div>

                    {/* Country scope switcher */}
                    <div
                        className="flex flex-wrap items-center gap-2 pt-1"
                        role="tablist"
                        aria-label="Trending scope"
                    >
                        {SCOPES.map((item) => {
                            const Icon = item.icon;
                            const active = scope === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setScope(item.id)}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                                        active
                                            ? 'bg-primary text-primary-foreground border-primary shadow-none'
                                            : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40'
                                    )}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Trends list */}
                {trendingLoading ? (
                    <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-muted-foreground select-none">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                        <p className="uppercase tracking-widest animate-pulse">Loading trends…</p>
                    </div>
                ) : trendingError ? (
                    <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-none dark:shadow-sm space-y-2">
                        <Flame className="w-8 h-8 text-primary mx-auto" />
                        <p className="font-bold text-foreground">Could not load trends</p>
                        <p className="text-sm text-muted-foreground">Please retry in a moment.</p>
                    </div>
                ) : trends.length === 0 ? (
                    <div className="rounded-2xl border border-border bg-card p-10 sm:p-12 text-center shadow-none dark:shadow-sm space-y-3">
                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Hash className="w-6 h-6" />
                        </span>
                        <p className="font-bold text-foreground text-base">No trends here yet</p>
                        <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                            Start the conversation by including a hashtag in your next post. Early
                            communities fall back to worldwide trends.
                        </p>
                        <button
                            type="button"
                            onClick={() => setScope('global')}
                            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
                        >
                            <Globe2 className="w-4 h-4" />
                            Browse global trends
                        </button>
                    </div>
                ) : (
                    <div
                        key={scope}
                        className="flex flex-col border border-border bg-card rounded-2xl overflow-hidden shadow-none dark:shadow-sm divide-y divide-border"
                    >
                        {trends.map((trend, index) => {
                            const tag = trend?.normalized_tag || trend?.tag;
                            if (!tag) return null;

                            return (
                                <Link
                                    key={tag}
                                    to={`/hashtag/${tag}`}
                                    className="group flex items-start gap-4 px-5 py-4 hover:bg-muted/40 transition-colors"
                                >
                                    <span className="w-7 shrink-0 pt-0.5 text-lg font-black tabular-nums text-muted-foreground group-hover:text-primary">
                                        {index + 1}
                                    </span>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold text-foreground group-hover:text-primary break-words">
                                                #{trend?.tag || tag}
                                            </span>
                                            {trend?.rising_fast === true && (
                                                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                                                    <Flame className="w-3 h-3" />
                                                    Rising fast
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {trend?.pulses_count ?? 0} Pulses &bull;{' '}
                                            {trend?.unique_authors_count ?? 0} voices
                                        </p>
                                    </div>

                                    <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                        {trend?.country && trend.country !== 'GLOBAL' ? trend.country : 'Global'}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

export default TrendingPage;
