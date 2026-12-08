// src/pages/NotificationsPage.jsx
import { useNavigate } from 'react-router-dom';
import { NotificationsFeed } from '../../features/notifications/NotificationsFeed';
import { useNotificationsList } from '../../features/notifications/useNotificationsQuery';
import { useMarkNotificationsRead } from '../../features/notifications/useNotificationsFeature';
import { Bell, CheckCheck, Loader2, Sparkles } from 'lucide-react';

export const NotificationsPage = () => {
    const navigate = useNavigate();
    const markNotificationsAsRead = useMarkNotificationsRead();
    const { unreadCount, notifications } = useNotificationsList();

    const handleOpenNotification = (_notification, url) => {
        if (url) navigate(url);
    };

    return (
        <div className="w-full max-w-[1280px] mx-auto px-4 md:px-0 flex flex-col lg:flex-row gap-12 text-scale-large">
            <div className="flex-1 min-w-0 flex flex-col gap-5 max-w-3xl">
            {/* Compact civic activity header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container">
                        <Bell className="w-3.5 h-3.5" />
                        <span>Civic Activity</span>
                        {unreadCount > 0 && (
                            <span className="rounded-full bg-primary-container/10 border border-primary-container/20 px-2 py-0.5 font-mono text-[10px]">
                                {unreadCount} new
                            </span>
                        )}
                    </div>
                    <h1 className="font-serif font-bold text-2xl sm:text-3xl text-foreground tracking-tight">
                        Notifications
                    </h1>
                    <p className="text-sm text-text-secondary max-w-xl">
                        Mentions, organizing updates, co-op endorsements, and invitations from your local jurisdictions.
                    </p>
                </div>

                <button
                    onClick={() => markNotificationsAsRead.mutate()}
                    disabled={markNotificationsAsRead.isPending || notifications.length === 0}
                    className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-text-primary hover:border-primary-container/40 hover:bg-surface-container-low transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                    {markNotificationsAsRead.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
                    ) : (
                        <CheckCheck className="w-4 h-4 text-primary-container" />
                    )}
                    <span>{markNotificationsAsRead.isPending ? 'Marking…' : 'Mark all as read'}</span>
                </button>
            </div>

            {unreadCount === 0 && notifications.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs text-text-secondary">
                    <Sparkles className="w-4 h-4 text-primary-container shrink-0" />
                    <span>You're all caught up. New civic activity will appear here in real time.</span>
                </div>
            )}

            <NotificationsFeed onOpenNotification={handleOpenNotification} />
            </div>
        </div>
    );
};
