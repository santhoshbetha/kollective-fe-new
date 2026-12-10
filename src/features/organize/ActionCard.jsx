import { useNavigate, useLocation } from 'react-router-dom';
import { useRsvpToAction } from './useOrganizeFeature';
import { getOrganizerName } from '../../utils/eventUtils';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { UserHoverCard } from '../../components/accounts/UserHoverCard';
import { RoleBadge } from '../../components/accounts/RoleBadge';
import { formatActionSchedule } from './actionSchedule';
import { resolveActionIssueCategory } from '../../utils/categoryUtils';
import { cn } from '@/lib/utils';
import {
    CalendarDays,
    CheckCircle2,
    HeartHandshake,
    MapPin,
    Megaphone,
    Share2,
    Star,
    Users,
} from 'lucide-react';

const SUPPORT_GOAL_FALLBACK = 100;

function categoryStyle(issue) {
    const key = String(issue || '').toLowerCase();
    if (key.includes('housing')) return 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400';
    if (key.includes('environment') || key.includes('water')) return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
    if (key.includes('health')) return 'border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400';
    if (key.includes('education')) return 'border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-400';
    if (key.includes('economy') || key.includes('co-op')) return 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400';
    if (key.includes('infrastructure') || key.includes('transit')) return 'border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400';
    return 'border-primary-container/25 bg-primary-container/10 text-primary-container';
}

export const ActionCard = ({ action, setToastMessage, linkedEventsCount = 0 }) => {
    const rsvpMutation = useRsvpToAction();
    const navigate = useNavigate();
    const location = useLocation();
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const isOrg = activeAccount?.type === 'organization';
    const isOrgAdmin = isOrg && ['admin', 'owner'].includes(activeAccount?.role?.toLowerCase());
    const isOrgNonAdmin = isOrg && !isOrgAdmin;
    const orgNonAdminTooltip = 'Only administrators can perform social actions on behalf of this organization';

    const currentRsvp = String(action?.user_rsvp_status || action?.userStatus || action?.rsvp || '').toLowerCase();
    const isAttending = currentRsvp === 'attending' || currentRsvp === 'going';
    const isInterested = currentRsvp === 'interested';

    const supporters = action?.supporters_count || action?.supportersCount || action?.participants_count || 0;
    const goal = Math.max(1, Number(action?.supporter_goal || action?.supporterGoal || SUPPORT_GOAL_FALLBACK));
    const progress = Math.min(100, Math.round((supporters / goal) * 100));
    const issue = resolveActionIssueCategory(action);
    const scopeLabel = action?.scope || 'Local';

    const triggerToast = (msg) => {
        if (setToastMessage) {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(''), 2000);
        }
    };

    const typeBadgeStyles =
        action?.type === 'Protest'
            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
            : action?.type === 'Town Hall'
                ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20'
                : 'bg-primary-container/10 text-primary-container border-primary-container/20';

    const handleNavigateToDetails = () => {
        if (action?.id) {
            navigate(`/organize/${action.id}`, {
                state: { returnTo: `${location.pathname}${location.search}` }
            });
        }
    };

    const handleSupport = (e) => {
        e.stopPropagation();
        if (isOrgNonAdmin) return;
        const targetStatus = isInterested ? 'None' : 'Interested';
        rsvpMutation.mutate({ actionId: action?.id, status: targetStatus });
        triggerToast(targetStatus === 'Interested' ? 'Issue supported!' : 'Support removed');
    };

    const author = action?.author || (typeof action?.organizer === 'object' ? action.organizer : {
        name: getOrganizerName(action?.author || action?.organizer),
        username: getOrganizerName(action?.author || action?.organizer),
    });

    return (
        <article
            data-testid="action-card"
            onClick={handleNavigateToDetails}
            className="rounded-2xl border border-border bg-card p-5 sm:p-6 relative overflow-hidden group shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4 text-left h-full cursor-pointer"
        >
            <div className="absolute -top-14 -right-14 h-32 w-32 rounded-full bg-primary-container/5 blur-2xl pointer-events-none group-hover:bg-primary-container/10 transition-colors" />

            <div data-testid="action-card-body" className="relative space-y-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        <span
                            data-testid="action-type-badge"
                            className={cn('rounded-md border px-2.5 py-1 text-xs font-black uppercase tracking-wider', typeBadgeStyles)}
                        >
                            {action?.type || 'Action'}
                        </span>
                        <span className="rounded-md border border-border bg-surface-container-low px-2.5 py-1 text-xs font-black uppercase tracking-wider text-text-secondary">
                            {scopeLabel}
                        </span>
                        {issue && (
                            <span className={cn('rounded-full border px-2.5 py-1 text-xs font-bold', categoryStyle(issue))}>
                                {issue}
                            </span>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(`${window.location.origin}/organize/${action?.id}`);
                            triggerToast('Campaign link copied');
                        }}
                        className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-container-low transition-colors cursor-pointer"
                        title="Share campaign"
                    >
                        <Share2 className="w-3.5 h-3.5" />
                    </button>
                </div>

                <div>
                    <h3
                        data-testid="action-title"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleNavigateToDetails();
                        }}
                        className="text-xl font-serif font-bold text-text-primary group-hover:text-primary-container transition-colors line-clamp-2 tracking-tight leading-snug"
                    >
                        {action?.title}
                    </h3>
                    <p className="mt-1.5 text-base text-foreground/85 leading-relaxed line-clamp-3">
                        {action?.demand || action?.description}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-base text-muted-foreground font-medium">
                    <span className="inline-flex items-center gap-1 min-w-0" data-testid="action-time">
                        <CalendarDays className="w-4 h-4 text-primary-container shrink-0" />
                        <span className="truncate">{formatActionSchedule(action)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 min-w-0" data-testid="action-location">
                        <MapPin className="w-4 h-4 text-primary-container shrink-0" />
                        <span className="truncate">{action?.location || 'Local district'}</span>
                    </span>
                </div>

                <div className="flex items-center gap-2 min-w-0 overflow-hidden rounded-xl border border-border bg-muted/50 px-2.5 py-2">
                    <div className="min-w-0 flex-1 overflow-hidden">
                        <UserHoverCard author={author}>
                            <span className="block min-w-0 truncate text-base text-muted-foreground">
                                Organized by{' '}
                                <span className="inline-block max-w-full align-bottom truncate min-w-0 font-semibold text-foreground hover:underline">
                                    {author?.name || getOrganizerName(author)}
                                </span>
                            </span>
                        </UserHoverCard>
                    </div>
                    <RoleBadge user={author} size="sm" className="shrink-0 ml-auto" />
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between text-base font-medium">
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Users className="w-4 h-4 text-primary-container" />
                            {supporters} / {goal} supporters
                        </span>
                        <span className={progress >= 100 ? 'text-emerald-500' : 'text-primary'}>
                            {progress}%
                        </span>
                    </div>
                    <div className="h-2 rounded-full border border-border bg-muted overflow-hidden">
                        <div
                            className={progress >= 100 ? 'h-full rounded-full bg-emerald-500' : 'h-full rounded-full bg-primary'}
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    {linkedEventsCount > 0 && (
                        <p className="inline-flex items-center gap-1 text-sm font-mono font-bold uppercase tracking-wider text-text-secondary">
                            <Megaphone className="w-3 h-3 text-primary-container" />
                            {linkedEventsCount} linked {linkedEventsCount === 1 ? 'rally / town hall' : 'rallies / town halls'}
                        </p>
                    )}
                </div>
            </div>

            <div className="relative flex flex-col gap-2.5 pt-4 mt-auto border-t border-border/60 select-none">
                <button
                    type="button"
                    data-testid="support-campaign-btn"
                    disabled={isOrgNonAdmin || rsvpMutation.isPending}
                    onClick={handleSupport}
                    className={cn(
                        'w-full h-10 px-4 rounded-xl text-sm font-semibold tracking-normal flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap',
                        isOrgNonAdmin
                            ? 'opacity-40 cursor-not-allowed bg-muted text-muted-foreground border border-border'
                            : isInterested
                                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20'
                                : 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm'
                    )}
                >
                    {isInterested ? <CheckCircle2 className="w-4 h-4" /> : <HeartHandshake className="w-4 h-4" />}
                    <span>{rsvpMutation.isPending ? 'Saving…' : isInterested ? 'Joined' : 'Support Issue'}</span>
                </button>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        data-testid="attend-btn"
                        disabled={isOrgNonAdmin || rsvpMutation.isPending}
                        title={isOrgNonAdmin ? orgNonAdminTooltip : undefined}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (isOrgNonAdmin) return;
                            const targetStatus = isAttending ? 'None' : 'Attending';
                            rsvpMutation.mutate({ actionId: action?.id, status: targetStatus });
                            triggerToast(targetStatus === 'Attending' ? 'Marked as Attending!' : 'RSVP Cancelled');
                        }}
                        className={cn(
                            'flex-1 h-10 px-3.5 rounded-xl border text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer',
                            isOrgNonAdmin
                                ? 'opacity-40 cursor-not-allowed border-border bg-muted text-muted-foreground'
                                : isAttending
                                    ? 'border-primary/40 bg-primary/10 text-primary'
                                    : 'border-border bg-muted/50 hover:bg-muted text-foreground'
                        )}
                    >
                        <CalendarDays className="w-4 h-4" />
                        <span>{isAttending ? 'Attending ✓' : 'Attend'}</span>
                    </button>

                    <button
                        type="button"
                        data-testid="interested-btn"
                        disabled={isOrgNonAdmin || rsvpMutation.isPending}
                        title={isOrgNonAdmin ? orgNonAdminTooltip : undefined}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (isOrgNonAdmin) return;
                            const targetStatus = isInterested ? 'None' : 'Interested';
                            rsvpMutation.mutate({ actionId: action?.id, status: targetStatus });
                            triggerToast(targetStatus === 'Interested' ? 'Marked as Interested!' : 'RSVP Cancelled');
                        }}
                        className={cn(
                            'h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center transition-colors cursor-pointer',
                            isOrgNonAdmin
                                ? 'opacity-40 cursor-not-allowed border-border bg-muted text-muted-foreground'
                                : isInterested
                                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                                    : 'border-border bg-muted/40 hover:bg-muted text-foreground'
                        )}
                        aria-label={isInterested ? 'Remove saved interest' : 'Save campaign'}
                    >
                        <Star className={cn('w-4 h-4', isInterested && 'fill-current')} />
                    </button>
                </div>
            </div>
        </article>
    );
};
