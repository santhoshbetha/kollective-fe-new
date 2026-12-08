// src/pages/posts/HomePage.jsx
import { useMemo } from 'react';
import { useStore } from '../../store/useStore';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { TimelineFeed } from '../../features/timeline/TimelineFeed';
import { TrendingWidget } from '../../components/TrendingWidget';
import { Activity, Flame, Globe2, PenLine, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const FEED_TABS = [
    { id: 'All Activity', label: 'All Activity', icon: Activity, description: 'The unified chronological home stream' },
    { id: 'Following', label: 'Following', icon: Users, description: 'People and organizations you follow', requiresAuth: true },
    { id: 'Voices', label: 'Voices', icon: PenLine, description: 'Long-form editorial and civic voice posts' },
    { id: 'Scholars & Press', label: 'Scholars & Press', icon: Globe2, description: 'Verified scholars, journalists, and newsrooms' },
    { id: 'Popular', label: 'Popular', icon: Flame, description: 'Trending and most-endorsed posts' },
];

export const HomePage = () => {
    const activeTab = useStore((state) => state.homeFeedTab);
    const setActiveTab = useStore((state) => state.setHomeFeedTab);
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

    const tabs = useMemo(
        () => FEED_TABS.filter((tab) => !tab.requiresAuth || isAuthenticated),
        [isAuthenticated]
    );

    const activeConfig = tabs.find((tab) => tab.id === activeTab) || tabs[0];
    const displayTab = activeConfig?.id || 'All Activity';

    return (
        <div className="w-full max-w-7xl mx-auto flex flex-col md:flex-row gap-0 md:gap-16">
            <div className="w-full flex-1 flex flex-col gap-3 md:max-w-3xl">
                {/* Civic feed tabs */}
                <div className="px-4 md:px-0 select-none">
                    <div
                        className="flex flex-wrap sm:flex-nowrap gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-sm overflow-x-auto no-scrollbar"
                        role="tablist"
                        aria-label="Feed filters"
                    >
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = displayTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    role="tab"
                                    aria-selected={isActive}
                                    title={tab.description}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold whitespace-nowrap transition-all cursor-pointer border',
                                        isActive
                                            ? 'bg-primary-container text-white border-primary-container shadow-sm'
                                            : 'bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-container-low border-transparent'
                                    )}
                                >
                                    <Icon className="w-3.5 h-3.5 shrink-0" />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>
                    <p className="px-1 pt-2 text-[11px] font-medium text-text-secondary/75">
                        {activeConfig?.description}
                    </p>
                </div>

                {/* Virtualized timeline feed */}
                <div className="-mx-4 md:mx-0 w-[calc(100%+2rem)] md:w-full">
                    <TimelineFeed />
                </div>
            </div>

            {/* Right sidebar */}
            <div className="hidden md:block">
                <TrendingWidget />
            </div>
        </div>
    );
};
