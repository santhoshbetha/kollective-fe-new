// src/features/notifications/NotificationRow.jsx
import { useState, useMemo } from 'react';
import { useToggleFollowUser } from './useNotificationsFeature';
import { useMarkNotificationRead } from './useNotificationsQuery';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useAccountsStore } from '../../store/useAccountsStore';
import { getAvatarInitials, getTeamsBackgroundColor } from '../../utils/avatarUtils';
import {
    Heart,
    MessageSquare,
    Award,
    Calendar,
    Bell,
    Scale,
    GraduationCap,
    Newspaper,
    Megaphone,
    Building2,
    CheckCheck,
    ExternalLink,
} from 'lucide-react';
import { ModerationAppealForm } from '../moderation/components/ModerationAppealForm';
import {
    isUnreadNotification,
    relativeNotificationTime,
    resolveNotificationUrl,
} from './notificationUtils';
import { cn } from '@/lib/utils';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};

const ROLE_META = {
    scholar: {
        label: 'Scholar',
        Icon: GraduationCap,
        className: 'bg-blue-500/15 text-blue-500 border-blue-500/25',
    },
    journalist: {
        label: 'Journalist',
        Icon: Newspaper,
        className: 'bg-teal-500/15 text-teal-500 border-teal-500/25',
    },
    activist: {
        label: 'Activist',
        Icon: Megaphone,
        className: 'bg-rose-500/15 text-rose-500 border-rose-500/25',
    },
    organization: {
        label: 'News Org',
        Icon: Building2,
        className: 'bg-amber-500/15 text-amber-500 border-amber-500/25',
    },
    candidate: {
        label: 'Candidate',
        Icon: Award,
        className: 'bg-violet-500/15 text-violet-500 border-violet-500/25',
    },
};

function roleMetaFor(actor) {
    if (!actor) return null;
    const type = String(actor.type || actor.role || '').toLowerCase();
    if (ROLE_META[type]) return ROLE_META[type];
    if (actor.badge_type && String(actor.badge_type).toLowerCase().includes('gold') && type === 'organization') {
        return ROLE_META.organization;
    }
    return null;
}

export function NotificationRow({ item, notification: propNotification, targetUrl, onOpen }) {
    const notification = item || propNotification;
    const toggleFollowUser = useToggleFollowUser();
    const markRead = useMarkNotificationRead();
    const [isAppealOpen, setIsAppealOpen] = useState(false);

    const authUser = useAuthStore((state) => state?.user);
    const storeFollowingIds = useAccountsStore((state) => state?.following_ids || state?.followingIds || EMPTY_ARRAY);
    const accountEntities = useAccountsStore((state) => state?.entities || EMPTY_OBJECT);

    const followingIds = useMemo(() => {
        const authIds = authUser?.following_ids || authUser?.followingIds || EMPTY_ARRAY;
        const entityIds = Object.values(accountEntities)
            .filter((acc) => acc?.following)
            .map((acc) => String(acc.id));
        return Array.from(
            new Set([
                ...(Array.isArray(authIds) ? authIds.map(String) : []),
                ...(Array.isArray(storeFollowingIds) ? storeFollowingIds.map(String) : []),
                ...entityIds,
            ])
        );
    }, [authUser, storeFollowingIds, accountEntities]);

    const isUnread = isUnreadNotification(notification);

    const isModerationNotice = Boolean(
        notification?.type === 'report' ||
            notification?.type === 'moderation' ||
            notification?.type === 'soft_delete' ||
            notification?.metadata?.sub_type === 'post_rejected' ||
            notification?.title?.toLowerCase().includes('soft-delete') ||
            notification?.title?.toLowerCase().includes('moderation') ||
            notification?.description?.toLowerCase().includes('soft-delete') ||
            notification?.description?.toLowerCase().includes('rejected') ||
            notification?.preview?.toLowerCase().includes('soft-delete') ||
            notification?.preview?.toLowerCase().includes('rejected')
    );

    const actor = notification?.actor || notification?.user || notification?.account;
    const actorId = notification?.actor_id || actor?.id;
    const actorName = actor?.name || actor?.display_name || actor?.username || 'Someone';
    const roleMeta = roleMetaFor(actor);

    // Avatar pic vs initials fallback
    const rawAvatarUrl = actor?.avatar_url || actor?.avatar;
    const hasValidAvatar = Boolean(
        rawAvatarUrl &&
            typeof rawAvatarUrl === 'string' &&
            rawAvatarUrl.trim() !== '' &&
            rawAvatarUrl !== '/default-avatar.jpg'
    );
    const actorInitials = (
        actor?.initials ? String(actor.initials).trim().toUpperCase() : getAvatarInitials(actorName)
    ) || '?';
    const avatarBgColor = getTeamsBackgroundColor(actorName || actorId || 'user');

    const isAlreadyFollowing = Boolean(
        notification?.following || actor?.following || (actorId && followingIds.includes(String(actorId)))
    );

    const handleFollowBack = (e, targetIdentifier) => {
        e.stopPropagation();
        if (!targetIdentifier) return;
        toggleFollowUser.mutate(targetIdentifier);
    };

    const handleMarkRead = (e) => {
        e.stopPropagation();
        if (!notification?.id || markRead.isPending) return;
        markRead.mutate(notification.id);
    };

    const handleOpen = (event) => {
        if (event?.target?.closest?.('button') || event?.target?.closest?.('a')) return;

        const url = targetUrl || resolveNotificationUrl(notification);

        if (isUnread && notification?.id) {
            markRead.mutate(notification.id);
        }

        if (onOpen) {
            onOpen(notification, url);
            return;
        }

        if (url) {
            window.location.assign(url);
        }
    };

    const mentionText =
        notification?.body ||
        notification?.text ||
        notification?.content ||
        notification?.preview ||
        notification?.preview_text ||
        'new mention';
    const followBodyText = notification?.body || notification?.preview || notification?.preview_text;
    const timestamp = relativeNotificationTime(notification?.inserted_at || notification?.time);
    const canOpen = Boolean(targetUrl || resolveNotificationUrl(notification));

    return (
        <div className="w-full pb-3">
            <div
                onClick={handleOpen}
                role={canOpen ? 'button' : undefined}
                tabIndex={canOpen ? 0 : undefined}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleOpen(event);
                    }
                }}
                className={cn(
                    'notification-item rounded-2xl p-4 sm:p-5 border relative transition-all duration-200 flex items-start gap-4 text-left font-sans group',
                    canOpen && 'cursor-pointer',
                    isUnread
                        ? 'border-primary-container/30 bg-primary-container/[0.04] shadow-[0_1px_0_0_rgba(200,13,68,0.08)] hover:bg-primary-container/[0.07]'
                        : 'border-border bg-card hover:border-primary-container/25 hover:bg-surface-container-low/60'
                )}
            >
                {isUnread && (
                    <div className="absolute top-4 bottom-4 left-0 w-[3px] rounded-r-full bg-primary-container pointer-events-none" />
                )}

                {/* Actor avatar + civic role badge */}
                <div className="relative shrink-0">
                    {actor ? (
                        <div
                            className={cn(
                                'w-11 h-11 rounded-full overflow-hidden border p-[1px] select-none flex items-center justify-center',
                                isUnread ? 'border-primary-container' : 'border-border'
                            )}
                        >
                            {hasValidAvatar ? (
                                <img
                                    alt={actorName}
                                    className="w-full h-full rounded-full object-cover"
                                    src={rawAvatarUrl}
                                />
                            ) : (
                                <div
                                    style={{ backgroundColor: avatarBgColor }}
                                    className="w-full h-full rounded-full flex items-center justify-center font-bold text-white uppercase select-none text-sm tracking-wider leading-none"
                                >
                                    <span>{actorInitials}</span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div
                            className={cn(
                                'w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 select-none',
                                isModerationNotice
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                    : 'bg-surface-container-highest border-border'
                            )}
                        >
                            {isModerationNotice ? (
                                <Scale className="w-5 h-5 text-amber-400 stroke-[2.5px]" />
                            ) : notification?.type === 'event' ? (
                                <Calendar className="w-5 h-5 text-primary-container" />
                            ) : (
                                <Bell className="w-5 h-5 text-primary-container" />
                            )}
                        </div>
                    )}

                    {roleMeta && (
                        <span
                            title={roleMeta.label}
                            className={cn(
                                'absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-full border flex items-center justify-center backdrop-blur-sm',
                                roleMeta.className
                            )}
                        >
                            <roleMeta.Icon className="w-3 h-3" aria-hidden="true" />
                            <span className="sr-only">{roleMeta.label}</span>
                        </span>
                    )}
                </div>

                <div className="flex-1 min-w-0 space-y-1 break-words whitespace-normal">
                    <div className="flex justify-between items-start gap-3 w-full min-w-0">
                        <div className="flex-1 min-w-0 text-sm sm:text-[15px] break-words whitespace-normal">
                            {roleMeta && (
                                <span className="mr-2 inline-flex items-center rounded-full border border-border bg-surface-container-low px-1.5 py-0.5 align-middle text-[9px] font-black uppercase tracking-wider text-text-secondary">
                                    {roleMeta.label}
                                </span>
                            )}

                            {(notification?.type === 'like' || notification?.type === 'favourite') && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong> liked your post{' '}
                                    <span className="text-primary-container font-serif italic break-words whitespace-normal">
                                        "{notification.postTitle || notification.body || notification.preview_text || notification.preview || 'Untitled'}"
                                    </span>
                                </p>
                            )}
                            {notification?.type === 'follow' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong>{' '}
                                    {followBodyText
                                        ? followBodyText.replace(new RegExp(`^${actorName}\\s*`, 'i'), '')
                                        : 'started following you'}
                                </p>
                            )}
                            {(notification?.type === 'comment' || notification?.type === 'reply') && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong> replied
                                    {notification?.body ? `: "${notification.body}"` : ' to your post'}
                                </p>
                            )}
                            {notification?.type === 'mention' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong> mentioned you:{' '}
                                    <span className="text-primary-container font-serif italic break-words whitespace-normal">
                                        "{mentionText}"
                                    </span>
                                </p>
                            )}
                            {notification?.type === 'post' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong> posted{' '}
                                    <span className="text-primary-container font-serif italic break-words whitespace-normal">
                                        "{notification.postTitle || notification.title || notification.body || notification.preview || 'new post'}"
                                    </span>
                                </p>
                            )}
                            {(notification?.type === 'event' || notification?.type === 'event_reminder') && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName || 'An organizer'}</strong>{' '}
                                    {notification.title || notification.body || 'shared an organizing event'}
                                </p>
                            )}
                            {notification?.type === 'participation_request' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong> requested to join your event.
                                </p>
                            )}
                            {notification?.type === 'participation_accepted' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    You're confirmed for{' '}
                                    <span className="text-primary-container font-serif italic">
                                        {notification.title || notification.body || 'the event'}
                                    </span>
                                    .
                                </p>
                            )}
                            {notification?.type === 'highlight' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actor?.name || 'System'}</strong>{' '}
                                    {notification.title || notification.body}
                                </p>
                            )}
                            {notification?.type === 'business_endorsement' && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold">{actorName}</strong> endorsed your co-op proposal
                                    {notification.title ? `: ${notification.title}` : '.'}
                                </p>
                            )}
                            {isModerationNotice && (
                                <p className="text-text-primary break-words whitespace-normal">
                                    <strong className="font-extrabold text-amber-400">Governance Notice:</strong>{' '}
                                    {notification.title || notification.body || notification.preview || 'A moderation soft-delete action was executed on your content.'}
                                </p>
                            )}

                            {!['like', 'favourite', 'follow', 'comment', 'reply', 'mention', 'post', 'event', 'event_reminder', 'participation_request', 'participation_accepted', 'highlight', 'business_endorsement'].includes(
                                notification?.type
                            ) &&
                                !isModerationNotice && (
                                    <p className="text-text-primary break-words whitespace-normal">
                                        <strong className="font-extrabold">{actorName}</strong>{' '}
                                        {notification?.body || notification?.title || notification?.preview || notification?.preview_text || 'interacted with you'}
                                    </p>
                                )}

                            {notification?.description && (
                                <p className="text-xs text-text-secondary mt-1 font-medium leading-relaxed break-words whitespace-normal">
                                    {notification.description}
                                </p>
                            )}

                            {notification?.commentText && (
                                <blockquote className="border-l-2 border-border pl-3 py-1 mt-2 text-sm text-text-secondary italic font-serif break-words whitespace-normal">
                                    "{notification.commentText}"
                                </blockquote>
                            )}
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="text-[11px] text-text-secondary font-mono whitespace-nowrap select-none">
                                {timestamp}
                            </span>
                            {isUnread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-container" title="Unread" />
                            )}
                        </div>
                    </div>

                    <div className="pt-2 flex items-center gap-2 select-none font-mono text-[10px] flex-wrap">
                        {notification?.type === 'like' && (
                            <span className="flex items-center gap-1.5 font-bold text-primary-container bg-primary-container/10 border border-primary-container/20 px-2.5 py-1 rounded-full uppercase tracking-wider">
                                <Heart className="w-3 h-3 fill-current" />
                                <span>New Like</span>
                            </span>
                        )}
                        {notification?.type === 'comment' && (
                            <span className="flex items-center gap-1.5 font-bold text-text-primary bg-surface-container-high border border-border px-2.5 py-1 rounded-full uppercase tracking-wider">
                                <MessageSquare className="w-3 h-3" />
                                <span>Reply</span>
                            </span>
                        )}
                        {notification?.type === 'highlight' && (
                            <span className="flex items-center gap-1.5 font-bold text-text-secondary bg-surface-container-high border border-border px-2.5 py-1 rounded-full uppercase tracking-wider">
                                <Award className="w-3 h-3 fill-current" />
                                <span>Community Highlight</span>
                            </span>
                        )}

                        {isModerationNotice && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsAppealOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-xl font-bold uppercase tracking-wider active:scale-95 transition-all cursor-pointer border text-[10px] outline-none bg-primary-container text-white border-primary-container font-extrabold flex items-center gap-1.5"
                            >
                                <Scale className="w-3.5 h-3.5 stroke-[2.5px]" />
                                <span>Dispute Soft-Delete</span>
                            </button>
                        )}

                        {notification?.type === 'follow' && !isAlreadyFollowing && (
                            <button
                                type="button"
                                onClick={(e) => handleFollowBack(e, actorId || actor?.username || actor?.name)}
                                disabled={toggleFollowUser.isPending}
                                className="px-3 py-1.5 rounded-xl font-bold uppercase tracking-wider active:scale-95 transition-all cursor-pointer border text-[10px] outline-none bg-primary-container text-white border-primary-container font-extrabold disabled:opacity-50"
                            >
                                Follow Back
                            </button>
                        )}

                        {isUnread && (
                            <button
                                type="button"
                                onClick={handleMarkRead}
                                disabled={markRead.isPending}
                                className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary hover:border-primary-container/40 transition-colors cursor-pointer disabled:opacity-50"
                                aria-label="Mark notification as read"
                            >
                                <CheckCheck className="w-3 h-3" />
                                <span>{markRead.isPending ? 'Saving…' : 'Mark read'}</span>
                            </button>
                        )}

                        {canOpen && (
                            <span className="ml-auto inline-flex items-center gap-1 text-text-secondary/70 font-bold uppercase tracking-wider group-hover:text-primary-container transition-colors">
                                <span>Open</span>
                                <ExternalLink className="w-3 h-3" />
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <ModerationAppealForm
                isOpen={isAppealOpen}
                onClose={() => setIsAppealOpen(false)}
                incidentId={
                    notification?.incident_id ||
                    notification?.incidentId ||
                    notification?.post_id ||
                    notification?.target_id ||
                    notification?.id
                }
            />
        </div>
    );
}
