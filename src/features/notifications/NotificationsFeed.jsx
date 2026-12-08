// src/features/notifications/NotificationsFeed.jsx
import React, { useMemo, useState } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { useNotificationsList } from './useNotificationsQuery';
import { NotificationRow } from './NotificationRow';
import {
    NOTIFICATION_FILTERS,
    isUnreadNotification,
    notificationCategory,
    resolveNotificationUrl,
} from './notificationUtils';
import { Bell, CheckCheck, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

export function NotificationsFeed({ onOpenNotification }) {
    // Real-time WebSocket coupled paginated notification stream
    const { notifications, fetchNextPage, hasNextPage, isFetchingNextPage, isPending, isError } =
        useNotificationsList();

    const [filter, setFilter] = useState('all');

    const counts = useMemo(() => {
        const next = { all: notifications.length };
        NOTIFICATION_FILTERS.forEach((tab) => {
            if (tab.id !== 'all') next[tab.id] = 0;
        });
        notifications.forEach((item) => {
            const category = notificationCategory(item);
            if (next[category] !== undefined) next[category] += 1;
        });
        return next;
    }, [notifications]);

    const filtered = useMemo(() => {
        if (filter === 'all') return notifications;
        return notifications.filter((item) => notificationCategory(item) === filter);
    }, [notifications, filter]);

    // Unread-first grouping keeps civic activity scannable without sacrificing
    // the virtualized list (synthetic header rows are keyed safely below).
    const rows = useMemo(() => {
        const unread = filtered.filter(isUnreadNotification);
        const read = filtered.filter((item) => !isUnreadNotification(item));

        const out = [];
        if (unread.length > 0) {
            out.push({ __groupHeader: true, id: 'unread-group', label: 'Unread activity', count: unread.length });
            out.push(...unread);
        }
        if (read.length > 0) {
            out.push({ __groupHeader: true, id: 'earlier-group', label: 'Earlier', count: read.length });
            out.push(...read);
        }
        return out;
    }, [filtered]);

    if (isPending) {
        return (
            <div className="max-w-3xl mx-auto py-16 flex flex-col items-center justify-center gap-4 text-xs text-text-secondary/60 select-none">
                <div className="w-6 h-6 rounded-full border-2 border-t-primary-container border-border animate-spin" />
                <p className="uppercase tracking-widest animate-pulse">Loading your civic activity…</p>
            </div>
        );
    }

    if (isError) {
        return (
            <div className="text-center py-12 text-rose-400 text-xs border border-border bg-card rounded-2xl max-w-3xl mx-auto select-none uppercase tracking-wider">
                Could not synchronize your notifications. Please retry in a moment.
            </div>
        );
    }

    return (
        <div className="w-full relative space-y-4">
            {/* Filter tabs */}
            <div
                className="flex flex-wrap items-center gap-2 pb-1"
                role="tablist"
                aria-label="Notification filters"
            >
                {NOTIFICATION_FILTERS.map((tab) => {
                    const active = filter === tab.id;
                    const count = counts[tab.id] || 0;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFilter(tab.id)}
                            className={cn(
                                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer',
                                active
                                    ? 'bg-primary-container text-white border-primary-container shadow-sm'
                                    : 'bg-card text-text-secondary border-border hover:text-text-primary hover:border-primary-container/40'
                            )}
                        >
                            <span className="whitespace-nowrap">{tab.label}</span>
                            {count > 0 && (
                                <span
                                    className={cn(
                                        'rounded-full px-1.5 py-0.5 text-[10px] font-mono font-black whitespace-nowrap',
                                        active ? 'bg-white/20 text-white' : 'bg-surface-container-high text-text-secondary'
                                    )}
                                >
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {rows.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-12 text-center shadow-sm animate-in fade-in duration-200">
                    {filter === 'all' ? (
                        <Bell className="w-8 h-8 text-text-secondary/40 mb-4 mx-auto" />
                    ) : (
                        <Inbox className="w-8 h-8 text-text-secondary/40 mb-4 mx-auto" />
                    )}
                    <h3 className="font-bold text-text-primary mb-1 text-xl">
                        {filter === 'all' ? 'No notifications yet' : 'Nothing in this channel'}
                    </h3>
                    <p className="text-text-secondary text-sm font-medium max-w-sm mx-auto leading-relaxed">
                        {filter === 'all'
                            ? "We'll let you know when your constituency, events, and organizations start moving."
                            : 'Try another filter or come back after more civic activity lands.'}
                    </p>
                </div>
            ) : (
                <Virtuoso
                    useWindowScroll
                    data={rows}
                    initialItemCount={Math.min(rows.length, 20)}
                    computeItemKey={(index, item) =>
                        item?.__groupHeader ? item.id : String(item?.id || index)
                    }
                    increaseViewportBy={350}
                    overscan={150}
                    endReached={() => {
                        if (hasNextPage && !isFetchingNextPage) fetchNextPage();
                    }}
                    components={{
                        List: React.forwardRef(({ children, style, ...props }, ref) => (
                            <div {...props} ref={ref} style={{ ...style }} className="flex flex-col w-full">
                                {children}
                            </div>
                        )),
                        Item: React.forwardRef(({ children, ...props }, ref) => (
                            <div {...props} ref={ref} className="w-full bg-transparent">
                                {children}
                            </div>
                        )),
                        Footer: () => {
                            if (isFetchingNextPage) {
                                return (
                                    <div className="py-8 flex flex-col items-center gap-3 border-t border-border text-[10px] text-text-secondary/50 select-none">
                                        <div className="w-5 h-5 rounded-full border-2 border-t-primary-container border-border animate-spin" />
                                        <p className="uppercase tracking-widest animate-pulse">Loading older activity…</p>
                                    </div>
                                );
                            }

                            if (!hasNextPage && rows.length > 0) {
                                return (
                                    <div className="py-8 text-center border-t border-border select-none">
                                        <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                                            You're all caught up
                                        </p>
                                    </div>
                                );
                            }

                            return null;
                        },
                    }}
                    itemContent={(index, item) => {
                        if (item?.__groupHeader) {
                            return (
                                <div className="flex items-center gap-3 px-1 pt-5 pb-2 select-none">
                                    <span className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                                        {item.label}
                                    </span>
                                    <span className="text-[10px] font-mono text-text-secondary/50">{item.count}</span>
                                    <span className="h-px flex-1 bg-border" />
                                    {item.id === 'unread-group' && (
                                        <CheckCheck className="w-3.5 h-3.5 text-primary-container" aria-hidden="true" />
                                    )}
                                </div>
                            );
                        }

                        const url = resolveNotificationUrl(item);

                        return (
                            <div className="w-full animate-in fade-in duration-100">
                                <NotificationRow
                                    item={item}
                                    targetUrl={url}
                                    onOpen={onOpenNotification}
                                />
                            </div>
                        );
                    }}
                />
            )}
        </div>
    );
}
