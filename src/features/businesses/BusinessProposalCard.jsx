import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserHoverCard } from '../../components/accounts/UserHoverCard';
import { RoleBadge } from '../../components/accounts/RoleBadge';
import { useEndorseProposal } from './useProposalsFeature';
import { EntityCoverFallback, hasEntityCover } from '../../utils/entityCovers';
import { CheckCircle2, HeartHandshake, Users } from 'lucide-react';

export const BusinessProposalCard = ({ prop, scopeLabel = 'local' }) => {
    const navigate = useNavigate();
    const endorseMutation = useEndorseProposal();
    const [imgFailed, setImgFailed] = useState(false);

    const endorsements = prop.endorsements_count ?? prop.upvotes_count ?? prop.endorsementCount ?? 0;
    const threshold = prop.endorsement_threshold ?? prop.endorsementThreshold ?? 25;
    const endorsed = Boolean(prop.endorsed_by_me ?? prop.endorsedByMe);
    const progress = threshold > 0 ? Math.min(100, Math.round((endorsements / threshold) * 100)) : 0;
    const quorumReached = prop.quorum_reached ?? endorsements >= threshold;

    const handleEndorse = (e) => {
        e.stopPropagation();
        if (endorseMutation.isPending) return;
        endorseMutation.mutate(prop.id);
    };

    const statusColors = quorumReached
        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
        : prop.status === 'Hot'
            ? 'bg-primary-container/15 text-primary-container border-primary-container/25'
            : 'bg-surface-container-high text-text-secondary border-border';

    const ownerHandle = typeof prop.owner === 'string'
        ? prop.owner
        : (prop.owner_name || prop.owner?.username || "creator");

    const ownerAvatarUrl = prop.ownerAvatar || prop.owner_avatar ||
        (typeof prop.owner === 'object' ? prop.owner?.avatar_url : null) ||
        prop.author?.avatar_url || prop.user?.avatar || prop.user?.avatar_url;

    const proposalImage = prop.image || prop.profile_image_url || prop.cover_image_url;
    const hasProposalImage = hasEntityCover(proposalImage);
    const proposer = prop.proposer || prop.owner || prop.user || prop.author || {
        name: ownerHandle,
        username: ownerHandle,
        avatar: ownerAvatarUrl,
    };
    const scopeBadgeLabel = String(scopeLabel || 'local').toUpperCase();

    return (
        <article
            key={prop.id}
            data-testid="proposal-card"
            onClick={() => navigate(`/proposals/${prop.id}`, { state: { returnTab: 'proposals' } })}
            className="border border-border p-5 sm:p-6 rounded-2xl group cursor-pointer bg-card shadow-sm hover:border-primary/40 hover:shadow-md transition-all duration-200 relative overflow-hidden flex flex-col justify-between gap-3"
        >
            <div className="absolute top-0 right-0 w-28 h-28 bg-primary-container/5 rounded-full blur-2xl -mr-12 -mt-12 group-hover:bg-primary-container/10 transition-colors pointer-events-none"></div>

            <div>
                {/* Header Row */}
                <div className="flex justify-between items-center mb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 bg-primary-container/10 rounded-lg flex items-center justify-center text-primary-container border border-primary-container/20 shrink-0">
                            <span className="material-symbols-outlined text-[16px]">
                                {prop.category === 'Infrastructure' ? 'deck' : prop.category === 'Agriculture' ? 'agriculture' : 'electric_bolt'}
                            </span>
                        </div>
                        <span className="text-[12px] font-extrabold uppercase tracking-wider text-text-secondary/70 truncate">
                            {prop.category === 'other' && (prop.custom_category || prop.metadata?.custom_category)
                                ? (prop.custom_category || prop.metadata?.custom_category)
                                : String(prop.category || 'General').replace(/_/g, ' ')}
                        </span>
                        <span className="rounded-md border border-border bg-surface-container-low px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-text-secondary shrink-0">
                            {scopeBadgeLabel}
                        </span>
                    </div>

                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border uppercase tracking-wider shrink-0 ${statusColors}`}>
                        {quorumReached ? 'Quorum reached' : (prop.status || 'Seeking support')}
                    </span>
                </div>

                {/* Proposal Image Banner (category fallback when absent) */}
                <div className="aspect-video w-full rounded-xl overflow-hidden mb-3 bg-black/40 border border-white/5 relative">
                    {hasProposalImage ? (
                        <img
                            src={proposalImage}
                            alt={prop.title || prop.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                                e.currentTarget.style.display = 'none';
                            }}
                        />
                    ) : (
                        <EntityCoverFallback
                            category={prop.category === 'other' ? (prop.custom_category || prop.metadata?.custom_category) : prop.category}
                            title={prop.title || prop.name}
                            kind="proposal"
                        />
                    )}
                </div>

                {/* Title */}
                <h2 className="font-serif text-lg sm:text-xl font-semibold text-text-primary tracking-tight group-hover:text-primary-container transition-colors line-clamp-1">
                    {prop.title || prop.name}
                </h2>

                {/* Description */}
                <p className="text-[14px] text-text-secondary leading-snug line-clamp-2 mt-1">
                    {prop.description}
                </p>

                {/* Creator Avatar & Handle Node */}
                <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-black/5 dark:border-white/5 select-none min-w-0">
                    <UserHoverCard author={proposer}>
                        <div className="flex items-center gap-2 min-w-0 cursor-pointer">
                            {ownerAvatarUrl && !imgFailed ? (
                                <img
                                    alt={ownerHandle}
                                    src={ownerAvatarUrl}
                                    data-testid="proposal-creator-avatar"
                                    className="w-6 h-6 rounded-full object-cover border border-primary/20 shrink-0"
                                    onError={() => setImgFailed(true)}
                                />
                            ) : (
                                <div
                                    data-testid="proposal-creator-avatar"
                                    className="w-6 h-6 rounded-full bg-primary-container/20 border border-primary-container/30 flex items-center justify-center text-[10px] font-bold text-primary-container shrink-0 font-mono"
                                >
                                    {ownerHandle ? ownerHandle[0].toUpperCase() : 'P'}
                                </div>
                            )}
                            <span className="text-xs font-bold text-text-secondary truncate min-w-0 font-mono hover:underline">@{ownerHandle}</span>
                        </div>
                    </UserHoverCard>
                    <RoleBadge user={proposer} size="xs" className="ml-auto" />
                </div>
            </div>

            <div className="space-y-3 pt-2">
                {/* Community endorsement / quorum progress */}
                <div className="space-y-1.5 bg-surface-container-low/60 p-2.5 rounded-xl border border-border">
                    <div className="flex justify-between text-xs font-bold">
                        <span className="inline-flex items-center gap-1.5 text-text-secondary">
                            <Users className="w-3.5 h-3.5 text-primary-container" />
                            {endorsements} / {threshold} endorsements
                        </span>
                        <span className={quorumReached ? 'text-emerald-500 font-extrabold' : 'text-primary-container font-extrabold'}>
                            {quorumReached ? 'Quorum met' : `${progress}%`}
                        </span>
                    </div>
                    <div
                        className="h-2 w-full bg-surface-container rounded-full overflow-hidden border border-border"
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Community endorsement progress"
                    >
                        <div
                            className={quorumReached ? 'h-full bg-emerald-500' : 'h-full bg-primary-container'}
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <div className="flex justify-between text-[10px] text-text-secondary/80 font-mono uppercase tracking-wider">
                        <span>{prop.city || prop.location || 'Local district'}</span>
                        <span>{quorumReached ? 'Ready for assembly' : `${Math.max(0, threshold - endorsements)} more needed`}</span>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border">
                    <span className="text-[10px] text-text-secondary/80 font-mono uppercase tracking-wider truncate">
                        {prop.cooperative_model ? 'Co-op governed' : 'Community proposal'}
                    </span>
                    <button
                        type="button"
                        data-testid="endorse-proposal-btn"
                        onClick={handleEndorse}
                        disabled={endorseMutation.isPending}
                        aria-pressed={endorsed}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 disabled:cursor-wait ${endorsed
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                            : 'bg-primary-container border-primary-container text-white hover:brightness-110'
                            }`}
                    >
                        {endorsed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <HeartHandshake className="w-3.5 h-3.5" />}
                        <span>{endorseMutation.isPending ? 'Saving…' : endorsed ? 'Endorsed' : 'Endorse'}</span>
                    </button>
                </div>
            </div>
        </article>
    );
};




