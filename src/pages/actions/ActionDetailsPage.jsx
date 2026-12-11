// src/pages/actions/ActionDetailsPage.jsx
import { useMemo, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useOrganizeActionsQuery, useRsvpToAction } from '../../features/organize/useOrganizeFeature';
import { formatActionSchedule } from '../../features/organize/actionSchedule';
import { resolveActionIssueCategory } from '../../utils/categoryUtils';
import {
  useAddEventComment,
  useEventCommentsQuery,
  useEventsQuery,
  useLikeEventComment,
} from '../../features/events/useEventsFeature';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { UserHoverCard } from '../../components/accounts/UserHoverCard';
import { UserAvatar } from '../../components/accounts/UserAvatar';
import { RoleBadge } from '../../components/accounts/RoleBadge';
import { getOrganizerName } from '../../utils/eventUtils';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flag,
  Layers,
  MapPin,
  Megaphone,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Share2,
  Sparkles,
  Star,
  Target,
  ThumbsUp,
  Users,
} from 'lucide-react';

const SUPPORT_GOAL_FALLBACK = 100;

const TABS = [
  { id: 'overview', label: 'Overview & Demands', Icon: Flag, testId: 'campaign-tab-overview' },
  { id: 'discussion', label: 'Discussion & Consensus', Icon: MessageSquare, testId: 'campaign-tab-discussion' },
  { id: 'events', label: 'Linked Events', Icon: CalendarDays, testId: 'campaign-tab-events' },
];

function resolveAuthor(action) {
  if (action?.author) return action.author;
  if (typeof action?.organizer === 'object' && action.organizer) return action.organizer;
  const name = getOrganizerName(action?.author || action?.organizer);
  return { name, username: name };
}

function normalizeCommentTree(rawComments) {
  const list = Array.isArray(rawComments) ? rawComments : [];
  const hasNested = list.some((c) => Array.isArray(c?.replies) && c.replies.length > 0);
  if (hasNested) return list.filter((c) => !c.parent_id);

  const childrenByParent = new Map();
  list.forEach((comment) => {
    const parentKey = comment?.parent_id ? String(comment.parent_id) : 'root';
    if (!childrenByParent.has(parentKey)) childrenByParent.set(parentKey, []);
    childrenByParent.get(parentKey).push(comment);
  });

  const attach = (comment) => ({
    ...comment,
    replies: (childrenByParent.get(String(comment.id)) || []).map(attach),
  });

  return (childrenByParent.get('root') || list).map(attach);
}

function DiscussionComment({ comment, depth = 0, onReply, onLike, likePending }) {
  const author = comment?.author || {};

  return (
    <div className={cn('space-y-2', depth > 0 && 'ml-3 sm:ml-5 border-l border-border pl-3 sm:pl-4')}>
      <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="flex items-start gap-2.5">
          <UserAvatar
            user={author}
            name={getOrganizerName(author)}
            className="w-8 h-8"
            showStatus={false}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <UserHoverCard author={author}>
                <span className="text-xs font-black text-text-primary hover:underline cursor-pointer truncate">
                  {author.name || author.username || 'Citizen'}
                </span>
              </UserHoverCard>
              <RoleBadge user={author} size="xs" />
              {comment?.inserted_at && (
                <span className="text-xs font-mono text-text-secondary/60">
                  {new Date(comment.inserted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-base text-text-primary/90 leading-relaxed whitespace-pre-line break-words">
              {comment?.content}
            </p>

            <div className="mt-2 flex items-center gap-3 font-mono text-xs font-bold uppercase tracking-wider text-text-secondary">
              <button
                type="button"
                disabled={likePending}
                onClick={() => onLike(comment)}
                className="inline-flex items-center gap-1 hover:text-primary-container transition-colors cursor-pointer disabled:opacity-50"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                {comment?.likes_count || 0} Endorse
              </button>
              <button
                type="button"
                onClick={() => onReply(comment)}
                className="inline-flex items-center gap-1 hover:text-primary-container transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Reply
              </button>
            </div>
          </div>
        </div>
      </div>

      {(comment?.replies || []).map((reply) => (
        <DiscussionComment
          key={reply.id}
          comment={reply}
          depth={depth + 1}
          onReply={onReply}
          onLike={onLike}
          likePending={likePending}
        />
      ))}
    </div>
  );
}

export const ActionDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useAuthStore((state) => state.user);
  const activeAccount = useAuthStore((state) => state.activeAccount);
  const isOrg = activeAccount?.type === 'organization';
  const isOrgAdmin = isOrg && ['admin', 'owner'].includes(activeAccount?.role?.toLowerCase());
  const isOrgNonAdmin = isOrg && !isOrgAdmin;
  const orgNonAdminTooltip = 'Only administrators can perform social actions on behalf of this organization';

  const rsvpToActionMutation = useRsvpToAction();
  const { organizeActions, organizeActionsLoading } = useOrganizeActionsQuery();
  const { events } = useEventsQuery();
  const addCommentMutation = useAddEventComment(id);
  const likeCommentMutation = useLikeEventComment(id);

  const [activeTab, setActiveTab] = useState('overview');
  const [toastMessage, setToastMessage] = useState('');
  const [commentText, setCommentText] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);

  const { data: rawComments } = useEventCommentsQuery(id, { enabled: activeTab === 'discussion' });

  const comments = useMemo(() => normalizeCommentTree(rawComments), [rawComments]);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2500);
  };

  const action = organizeActions.find((a) => String(a.id) === String(id));

  const linkedEvents = useMemo(() => {
    if (!action) return [];
    return (events || [])
      .filter((event) => {
        const campaignId = event?.metadata?.campaign_id || event?.campaign_id;
        return campaignId && String(campaignId) === String(action.id);
      })
      .sort((a, b) => new Date(a.start_time || 0).getTime() - new Date(b.start_time || 0).getTime());
  }, [events, action]);

  if (organizeActionsLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-full border-4 border-t-primary-container border-border animate-spin" />
        <p className="text-text-secondary text-sm font-bold uppercase tracking-widest">
          Loading campaign workspace…
        </p>
      </div>
    );
  }

  if (!action) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-0 py-12 text-center">
        <Flag className="w-12 h-12 text-primary-container mx-auto mb-4" />
        <h3 className="font-black text-text-primary text-xl mb-2">Campaign Not Found</h3>
        <p className="text-text-secondary text-sm mb-6 max-w-md mx-auto">
          The issue campaign you are looking for does not exist or has been removed.
        </p>
        <button
          onClick={() => navigate('/organize')}
          className="px-6 py-2.5 bg-primary-container text-white font-black uppercase tracking-wider rounded-xl text-xs hover:brightness-110 active:scale-95 transition-all cursor-pointer border-none"
        >
          Return to Organize
        </button>
      </div>
    );
  }

  const currentRsvp = String(action?.user_rsvp_status || action?.userStatus || action?.rsvp || '').toLowerCase();
  const isAttending = currentRsvp === 'attending' || currentRsvp === 'going';
  const isInterested = currentRsvp === 'interested';

  const defaultDescriptions = {
    'action-1': 'A massive public demonstration organized to demand secure, affordable, and dignified housing for all citizens in the Downtown District. We will assemble peacefully and walk towards City Hall.',
    'action-2': 'A community forum to discuss safety concerns, mutual aid networks, and local resilience protocols for District 4 neighbors. Representatives from the local council will be present.',
    'action-3': 'A collaborative brainstorming session focused on establishing community-led cooperative gardens, vertical hydroponic farms, and local food distribution networks.',
    'action-4': 'A public march and rally calling for the creation of community-owned clean energy jobs, solar microgrids, and green infrastructure investments.',
  };

  const description =
    action?.description ||
    defaultDescriptions[action?.id] ||
    'Join other community members in this grassroots action. Let us organize, mobilize, and create positive local impact together.';

  const author = resolveAuthor(action);
  const supporters =
    action?.supporters_count || action?.supportersCount || action?.participants_count || action?.attendeesCount || 0;
  const goal = Math.max(1, Number(action?.supporter_goal || action?.supporterGoal || SUPPORT_GOAL_FALLBACK));
  const progress = Math.min(100, Math.round((supporters / goal) * 100));
  const issue = resolveActionIssueCategory(action);
  const demand = action?.demand || action?.metadata?.demand;
  const scopeLabel = action?.scope || 'Local';
  const civicDiscussion = action?.civic_discussion ?? action?.metadata?.civic_discussion ?? true;
  const creatorId = action?.created_by || action?.creator_id || action?.creatorId || action?.author?.id;
  const isCreator = Boolean(currentUser?.id && creatorId && String(currentUser.id) === String(creatorId));

  const handleSupportToggle = () => {
    if (isOrgNonAdmin) return;
    const newStatus = isInterested ? 'None' : 'Interested';
    rsvpToActionMutation.mutate({ actionId: action?.id, status: newStatus });
    triggerToast(newStatus === 'Interested' ? 'Issue supported!' : 'Support removed');
  };

  const handleAttendToggle = () => {
    if (isOrgNonAdmin) return;
    const newStatus = isAttending ? 'None' : 'Attending';
    rsvpToActionMutation.mutate({ actionId: action?.id, status: newStatus });
    triggerToast(newStatus === 'Attending' ? 'Marked as Attending!' : 'RSVP Cancelled');
  };

  const handleAmplify = async () => {
    try {
      const url = `${window.location.origin}/organize/${action?.id}`;
      await navigator.clipboard.writeText(`${action?.title} — ${url}`);
      triggerToast('Campaign link copied — share it to the feed');
    } catch {
      triggerToast('Could not copy campaign link');
    }
  };

  const handleSubmitComment = (e) => {
    e.preventDefault();
    const text = commentText.trim();
    if (!text) return;

    addCommentMutation.mutate(
      {
        eventId: action?.id,
        commentText: text,
        parentId: replyTarget?.id || null,
      },
      {
        onSuccess: () => {
          setCommentText('');
          setReplyTarget(null);
          triggerToast(replyTarget ? 'Reply posted' : 'Contribution posted');
        },
        onError: () => triggerToast('Could not post contribution'),
      }
    );
  };

  const handleLikeComment = (comment) => {
    if (!comment?.id) return;
    likeCommentMutation.mutate(comment.id, {
      onSuccess: () => triggerToast('Endorsement recorded'),
    });
  };

  const handleOrganizeEvent = () => {
    const params = new URLSearchParams({
      campaign_id: String(action?.id || ''),
      scope: action?.target_scope || String(scopeLabel).toLowerCase(),
      title: `${action?.title} — Organizing Event`,
    });
    if (action?.location) params.set('location', action.location);
    navigate(`/events/create?${params.toString()}`);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-0 relative pb-20 text-left">
      {/* Back navigation */}
      <div className="mb-5 flex items-center justify-between select-none">
        <button
          type="button"
          data-testid="back-to-organize-btn"
          onClick={() => navigate(location.state?.returnTo || '/organize')}
          className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors font-bold text-xs uppercase tracking-wider group cursor-pointer border-none bg-transparent font-mono"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          Back to Organize
        </button>

        <div className="flex items-center gap-2">
          {isCreator && (
            <button
              type="button"
              data-testid="edit-action-btn"
              onClick={() => navigate(`/organize/${action.id}/edit`, { state: location.state })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary-container/30 bg-primary-container/10 px-3 py-2 text-xs font-black uppercase tracking-wider text-primary-container hover:bg-primary-container/15 transition-all cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Action
            </button>
          )}

          <button
            type="button"
            onClick={handleAmplify}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-black uppercase tracking-wider text-text-secondary hover:text-primary-container hover:border-primary-container/40 transition-all cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Amplify
          </button>
        </div>
      </div>

      {/* Campaign header */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 shadow-sm relative overflow-hidden">
        <div className="absolute -top-16 -right-16 h-36 w-36 rounded-full bg-primary-container/5 blur-3xl pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            <span
              data-testid="action-type-badge"
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-black uppercase tracking-wider',
                action?.type === 'Protest'
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                  : action?.type === 'Town Hall'
                    ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20'
                    : 'bg-primary-container/10 text-primary-container border-primary-container/20'
              )}
            >
              {action?.type}
            </span>
            <span className="rounded-md border border-border bg-surface-container-low px-2.5 py-1 text-xs font-black uppercase tracking-wider text-text-secondary">
              {scopeLabel}
            </span>
            {issue && (
              <span className="rounded-full border border-primary-container/25 bg-primary-container/10 px-2.5 py-1 text-xs font-bold text-primary-container">
                {issue}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-gold-muted">
            <Sparkles className="w-3.5 h-3.5" />
            <span className="text-xs font-black uppercase tracking-widest font-mono">Grassroots Campaign</span>
          </div>
        </div>

        <h1 className="mt-3 font-headline-lg text-2xl sm:text-3xl md:text-4xl font-extrabold text-text-primary leading-tight tracking-tight break-words">
          {action?.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-secondary">
          <span>Initiated by</span>
          <span data-testid="action-organizer-avatar">
            <UserAvatar
              user={author}
              name={getOrganizerName(author)}
              className="w-7 h-7"
              showStatus={false}
            />
          </span>
          <UserHoverCard author={author}>
            <span data-testid="action-organizer" className="text-primary-container font-bold hover:underline cursor-pointer">
              {getOrganizerName(author)}
            </span>
          </UserHoverCard>
          <RoleBadge user={author} size="sm" />
        </div>

        {/* Momentum bar */}
        <div className="mt-5 space-y-1.5">
          <div className="flex items-center justify-between text-sm font-bold">
            <span className="inline-flex items-center gap-1.5 text-text-secondary font-mono uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-primary-container" />
              {supporters} / {goal} supporters
            </span>
            <span className={progress >= 100 ? 'text-emerald-500' : 'text-primary-container'}>
              {progress}%
            </span>
          </div>
          <div className="h-2.5 rounded-full border border-border bg-surface-container overflow-hidden">
            <div
              className={cn('h-full transition-all', progress >= 100 ? 'bg-emerald-500' : 'bg-primary-container')}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Primary actions */}
        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="support-campaign-btn"
            disabled={isOrgNonAdmin || rsvpToActionMutation.isPending}
            onClick={handleSupportToggle}
            className={cn(
              'flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all border',
              isOrgNonAdmin
                ? 'opacity-40 cursor-not-allowed border-border text-text-secondary'
                : isInterested
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : 'bg-primary-container border-primary-container text-white hover:brightness-110 active:scale-[0.99] crimson-glow'
            )}
          >
            {isInterested ? <CheckCircle2 className="w-4 h-4" /> : <Star className="w-4 h-4" />}
            {rsvpToActionMutation.isPending ? 'Saving…' : isInterested ? 'Joined Campaign' : 'Sign / Join Campaign'}
          </button>

          <button
            type="button"
            onClick={handleAmplify}
            className="px-4 py-3 rounded-xl border border-border bg-surface-container-low text-text-primary font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:border-primary-container/40 transition-all cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-primary-container" />
            Amplify to Feed
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-sm" role="tablist">
        {TABS.map((tab) => {
          const Icon = tab.Icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              data-testid={tab.testId}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer',
                activeTab === tab.id
                  ? 'border-primary-container bg-primary-container text-white shadow-sm'
                  : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-container-low'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="mt-5 space-y-5 animate-in fade-in duration-150">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-text-secondary font-mono mb-2">
                The Issue
              </h3>
              <p data-testid="action-description" className="text-text-primary/90 text-base leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </div>

            {demand && (
              <div className="rounded-xl border border-primary-container/20 bg-primary-container/5 p-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-primary-container font-mono mb-1.5">
                  <Target className="w-3.5 h-3.5" />
                  The Demand
                </h3>
                <p className="text-text-primary text-base leading-relaxed whitespace-pre-line">{demand}</p>
                {action?.target_official && (
                  <p className="mt-2 text-xs text-text-secondary font-medium">
                    Targeted at <span className="font-bold text-text-primary">{action.target_official}</span>
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-border pt-4">
              <div className="flex items-start gap-2.5">
                <CalendarDays className="w-4 h-4 text-primary-container mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase font-black text-text-secondary tracking-wider font-mono">Date</p>
                  <p data-testid="action-time" className="text-base font-bold text-text-primary mt-0.5">
                    {formatActionSchedule(action)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-primary-container mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase font-black text-text-secondary tracking-wider font-mono">Location</p>
                  <p data-testid="action-location" className="text-base font-bold text-text-primary mt-0.5">
                    {action?.location || 'Location TBA'}
                  </p>
                </div>
              </div>
            </div>

            {isAttending && action?.meetingLink && (
              <div className="p-4 bg-primary-container/5 border border-primary-container/20 rounded-xl flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-primary-container">
                  <Layers className="w-4 h-4" />
                  <p className="text-[11px] font-black uppercase tracking-wider font-mono">Secure Access Link</p>
                </div>
                <a
                  href={action.meetingLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-bold text-text-primary hover:underline break-all"
                >
                  {action.meetingLink}
                </a>
              </div>
            )}
          </div>

          {/* Organizer roster */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-text-secondary font-mono mb-3">
              <Users className="w-3.5 h-3.5 text-primary-container" />
              Organizer Roster
            </h3>
            <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-container-low p-3">
              <span data-testid="action-roster-avatar">
                <UserAvatar
                  user={author}
                  name={getOrganizerName(author)}
                  className="w-10 h-10"
                  showStatus={false}
                />
              </span>
              <div className="min-w-0">
                <p className="text-base font-black text-text-primary truncate">{getOrganizerName(author)}</p>
                <p className="text-xs text-text-secondary truncate">
                  {author?.handle || (author?.username ? `@${author.username}` : 'Campaign lead')}
                </p>
              </div>
              <RoleBadge user={author} size="sm" className="ml-auto" />
            </div>
          </div>

          {/* RSVP controls retained for event logistics */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <p className="text-xs font-black uppercase tracking-widest text-text-secondary font-mono mb-2.5">
              Event logistics
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                data-testid="attend-btn"
                disabled={isOrgNonAdmin || rsvpToActionMutation.isPending}
                title={isOrgNonAdmin ? orgNonAdminTooltip : undefined}
                onClick={handleAttendToggle}
                className={cn(
                  'flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all border',
                  isOrgNonAdmin
                    ? 'opacity-40 cursor-not-allowed bg-surface-container-low border-border text-text-secondary'
                    : isAttending
                      ? 'bg-primary-container text-white border-primary-container crimson-glow cursor-pointer'
                      : 'bg-surface-container-low border-border text-text-primary hover:border-primary-container/40 cursor-pointer'
                )}
              >
                {isOrgNonAdmin
                  ? 'Attend (Admin Only)'
                  : isAttending
                    ? 'Attending ✓'
                    : isOrgAdmin
                      ? 'Attend (as Org)'
                      : 'Attend Action'}
              </button>

              <button
                type="button"
                data-testid="interested-btn"
                disabled={isOrgNonAdmin || rsvpToActionMutation.isPending}
                title={isOrgNonAdmin ? orgNonAdminTooltip : undefined}
                onClick={() => {
                  if (isOrgNonAdmin) return;
                  const newStatus = isInterested ? 'None' : 'Interested';
                  rsvpToActionMutation.mutate({ actionId: action?.id, status: newStatus });
                  triggerToast(newStatus === 'Interested' ? 'Marked as Interested!' : 'RSVP Cancelled');
                }}
                className={cn(
                  'flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all border',
                  isOrgNonAdmin
                    ? 'opacity-40 cursor-not-allowed border-border text-text-secondary bg-transparent'
                    : isInterested
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400 cursor-pointer'
                      : 'border-border hover:border-primary-container/40 text-text-primary bg-transparent cursor-pointer'
                )}
              >
                {isOrgNonAdmin ? 'Interested (Admin Only)' : isInterested ? 'Interested ✓' : isOrgAdmin ? 'Interested (as Org)' : 'Mark as Interested'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DISCUSSION & CONSENSUS */}
      {activeTab === 'discussion' && (
        <div data-testid="discussion-section" className="mt-5 space-y-4 animate-in fade-in duration-150">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-text-secondary font-mono">
                <MessageSquare className="w-3.5 h-3.5 text-primary-container" />
                Civic Assembly
              </h3>
              <span className={cn(
                'rounded-full border px-2 py-0.5 text-xs font-black uppercase tracking-wider font-mono',
                civicDiscussion
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-border bg-surface-container-low text-text-secondary'
              )}>
                {civicDiscussion ? 'Consensus open' : 'Read only'}
              </span>
            </div>

            <p className="text-sm text-text-secondary leading-relaxed mb-3">
              Debate the demand, surface evidence, and endorse constructive proposals. Verified scholars and journalists are highlighted.
            </p>

            {replyTarget && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-primary-container/20 bg-primary-container/5 px-3 py-1.5 text-xs font-bold text-primary-container">
                <span className="truncate">Replying to {replyTarget.author?.name || 'citizen'}</span>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="underline cursor-pointer bg-transparent border-none text-primary-container"
                >
                  cancel
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitComment} className="space-y-2">
              <textarea
                data-testid="campaign-comment-input"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                rows={3}
                className="w-full bg-surface-container-low border border-border rounded-xl px-3.5 py-2.5 text-base text-text-primary focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all resize-none"
                placeholder={civicDiscussion ? 'Add your perspective, evidence, or proposal…' : 'Discussion is disabled for this campaign.'}
                disabled={!civicDiscussion || addCommentMutation.isPending}
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  data-testid="campaign-comment-submit"
                  disabled={!civicDiscussion || !commentText.trim() || addCommentMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary-container px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border-none"
                >
                  <Send className="w-3.5 h-3.5" />
                  {addCommentMutation.isPending ? 'Posting…' : replyTarget ? 'Post Reply' : 'Post Contribution'}
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-3">
            {comments.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
                <MessageSquare className="w-8 h-8 text-primary-container mx-auto mb-2" />
                <p className="text-sm font-bold text-text-primary">No contributions yet</p>
                <p className="text-xs text-text-secondary mt-1">Start the civic assembly by defining what would make this demand winnable.</p>
              </div>
            ) : (
              comments.map((comment) => (
                <DiscussionComment
                  key={comment.id}
                  comment={comment}
                  onReply={setReplyTarget}
                  onLike={handleLikeComment}
                  likePending={likeCommentMutation.isPending}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* LINKED EVENTS */}
      {activeTab === 'events' && (
        <div className="mt-5 space-y-4 animate-in fade-in duration-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-primary-container/20 bg-card p-4 shadow-sm">
            <div>
              <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-text-secondary font-mono">
                <CalendarDays className="w-3.5 h-3.5 text-primary-container" />
                Organizing Events
              </h3>
              <p className="text-sm text-text-secondary mt-1">
                Turn this campaign into a rally, town hall, or volunteer meetup.
              </p>
            </div>
            <button
              type="button"
              data-testid="organize-event-btn"
              onClick={handleOrganizeEvent}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-container px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Organize an Event
            </button>
          </div>

          {linkedEvents.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
              <Megaphone className="w-8 h-8 text-primary-container mx-auto mb-2" />
              <p className="text-sm font-bold text-text-primary">No linked events yet</p>
              <p className="text-xs text-text-secondary mt-1 max-w-sm mx-auto">
                Organize the first rally or town hall for this campaign and it will appear here with shared scope and location.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {linkedEvents.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  data-testid="linked-event-card"
                  onClick={() => navigate(`/events/${event.id}`)}
                  className="rounded-2xl border border-border bg-card p-4 text-left hover:border-primary/40 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[9px] font-black uppercase tracking-wider text-primary-container">
                    <Megaphone className="w-3 h-3" />
                    {event.type || event.category || 'Event'}
                  </div>
                  <h4 className="mt-1.5 text-sm font-black text-text-primary line-clamp-2">{event.title}</h4>
                  <div className="mt-2 space-y-1 text-[11px] text-text-secondary font-medium">
                    <p className="inline-flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-primary-container" />
                      {event.time || (event.start_time ? new Date(event.start_time).toLocaleString() : 'Date TBD')}
                    </p>
                    <p className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-primary-container" />
                      <span className="truncate">{event.location || event.location_name || 'Location TBA'}</span>
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-card border border-primary-container/30 px-6 py-3 rounded-xl shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4 duration-200 font-mono text-xs select-none">
          <span className="material-symbols-outlined text-primary-container text-sm">info</span>
          <span className="font-bold uppercase tracking-wider">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
