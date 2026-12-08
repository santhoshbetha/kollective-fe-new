// src/features/notifications/notificationUtils.js
export const NOTIFICATION_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'mentions', label: 'Mentions & Replies' },
    { id: 'follows', label: 'Follows' },
    { id: 'events', label: 'Events & Organizing' },
    { id: 'organizations', label: 'Organizations & Co-Ops' },
];

const MENTION_TYPES = new Set(['mention', 'reply', 'comment', 'chat_mention']);
const EVENT_TYPES = new Set([
    'event',
    'event_reminder',
    'event_update',
    'participation_accepted',
    'participation_request',
]);
const ORG_TYPES = new Set([
    'organization',
    'org_invite',
    'organization_invite',
    'business_endorsement',
    'business_proposal',
    'coop_invite',
    'cooperative_endorsement',
]);

export function notificationCategory(notification) {
    const type = String(notification?.type || '').toLowerCase();
    const targetType = String(notification?.target?.type || notification?.target_type || '').toLowerCase();
    const metaCategory = String(notification?.metadata?.category || '').toLowerCase();

    if (MENTION_TYPES.has(type)) return 'mentions';
    if (type === 'follow') return 'follows';
    if (EVENT_TYPES.has(type) || targetType === 'event') return 'events';
    if (
        ORG_TYPES.has(type) ||
        ORG_TYPES.has(metaCategory) ||
        ['organization', 'business', 'businessproposal'].includes(targetType)
    ) {
        return 'organizations';
    }
    return 'all';
}

export function isUnreadNotification(notification) {
    return Boolean(
        notification?.unread ||
            notification?.is_read === false ||
            notification?.read === false
    );
}

/**
 * Resolve a notification to an in-app route. Prefers the backend-provided
 * target_url, then derives a safe fallback from the polymorphic target.
 */
export function resolveNotificationUrl(notification) {
    if (!notification) return null;

    const direct = notification.target_url || notification.target?.url;
    if (direct) return direct;

    const type = String(notification.type || '').toLowerCase();
    const targetType = String(notification?.target?.type || notification.target_type || '').toLowerCase();
    const meta = notification.metadata || {};
    const targetId = notification?.target?.id || notification?.target_id;

    if (type === 'follow') {
        const handle = notification.actor?.username || notification.actor?.handle;
        return handle ? `/@${String(handle).replace(/^@/, '')}` : null;
    }

    if (['like', 'favourite', 'reply', 'mention', 'reblog'].includes(type)) {
        const postId = meta.post_id || notification.post_id || targetId;
        return postId ? `/post/${postId}` : null;
    }

    if (['event', 'event_reminder', 'event_update', 'participation_accepted', 'participation_request'].includes(type)) {
        const eventId = meta.event_id || notification.event_id || targetId;
        return eventId ? `/events/${eventId}` : '/events';
    }

    if (targetType.includes('proposal')) {
        return targetId ? `/proposals/${targetId}` : '/businesses';
    }
    if (targetType.includes('business')) {
        return targetId ? `/businesses/${targetId}` : '/businesses';
    }
    if (targetType.includes('event')) {
        return targetId ? `/events/${targetId}` : '/events';
    }
    if (targetType.includes('organization') || targetType.includes('invitation')) {
        return '/settings?tab=invitations';
    }
    if (targetType.includes('post') || targetType.includes('comment')) {
        return targetId ? `/post/${targetId}` : null;
    }

    return null;
}

export function relativeNotificationTime(value) {
    if (!value) return 'Recent';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Recent';

    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;

    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
