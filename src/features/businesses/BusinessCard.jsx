// src/components/BusinessCard.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EntityCoverFallback, hasEntityCover } from '../../utils/entityCovers';
import { shareEntity } from '../../utils/entityShare';
import { useDirectMessageStore } from '../../store/useDirectMessageStore';
import { BusinessContactModal } from './components/BusinessContactModal';
import { UserHoverCard } from '../../components/accounts/UserHoverCard';
import { Star, MapPin, Clock, Phone, Globe, Share2, MessageSquare, CheckCircle2 } from 'lucide-react';
import { cn } from "@/lib/utils";

const CATEGORY_LABELS = {
    food_beverage: 'Food & Beverage',
    sustainable_energy: 'Sustainable Energy',
    healthcare: 'Healthcare',
    agriculture: 'Agriculture',
    infrastructure: 'Infrastructure',
    cooperative: 'Cooperative',
    technology: 'Technology',
    retail: 'Retail',
    services: 'Services',
    manufacturing: 'Manufacturing',
    construction: 'Construction',
    education: 'Education',
    online: 'Online',
    other: 'Other',
};

function formatCategoryLabel(value) {
    if (!value) return 'Local Business';
    const key = String(value).toLowerCase();
    if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
    return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const BusinessCard = ({ biz }) => {
    const navigate = useNavigate();
    const [imgError, setImgError] = useState(false);
    const [contactOpen, setContactOpen] = useState(false);
    const [toast, setToast] = useState('');

    const coverUrl = biz.profile_image_url || biz.cover_image_url || biz.image;
    const hasValidImage = hasEntityCover(coverUrl) && !imgError;
    const displayCategory = biz.category === 'other' && (biz.custom_category || biz.metadata?.custom_category)
        ? (biz.custom_category || biz.metadata?.custom_category)
        : formatCategoryLabel(biz.category);

    const ownerAvatarCandidates = [
        biz.ownerAvatar,
        biz.owner_avatar,
        typeof biz.owner === 'object' ? biz.owner?.avatar_url : null,
        biz.user?.avatar_url,
        biz.user?.avatar,
    ];
    const ownerAvatarUrl =
        ownerAvatarCandidates.find(
            (value) => typeof value === 'string' && value.trim().length > 0
        ) || null;

    // Keyed by URL so a new owner image automatically clears the previous error.
    const [ownerImgErrorUrl, setOwnerImgErrorUrl] = useState(null);
    const ownerImgError = Boolean(ownerAvatarUrl) && ownerImgErrorUrl === ownerAvatarUrl;

    const handleCardClick = (bizId, e) => {
        if (e.target.closest('button') || e.target.closest('a')) {
            return;
        }
        navigate(`/businesses/${bizId}`);
    };

    // 💬 CONTACT WIRING (Gap 4): Resolve the operator's handle from any of the
    // supported owner payload shapes, then deep-link into the private message module.
    const resolveOwnerHandle = () => {
        const raw =
            (typeof biz.owner === 'object' && (biz.owner?.handle || biz.owner?.username)) ||
            (typeof biz.owner === 'string' ? biz.owner : null) ||
            biz.owner_name ||
            biz.owner?.username ||
            null;

        return raw ? String(raw).trim().replace(/^@/, '') : null;
    };

    const handleContactClick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setContactOpen(true);
    };

    const handleMessageClick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        const handle = resolveOwnerHandle();
        if (!handle) return;
        useDirectMessageStore.getState().openDM({
            id: biz.owner?.id || biz.owner_id,
            username: handle,
            name: biz.owner?.display_name || biz.owner?.name || handle,
            avatar: ownerAvatarUrl
        });
    };

    const handleShareClick = async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const result = await shareEntity({
            title: biz.name,
            text: `Check out ${biz.name} on Kollective`,
            url: `${window.location.origin}/businesses/${biz.id}`
        });
        if (result.shared) setToast('Business shared!');
        else if (result.copied) setToast('Business link copied to clipboard!');
        setTimeout(() => setToast(''), 2200);
    };

    return (
        <article
            key={`biz-card-node-${biz.id}`}
            data-testid="business-card"
            onClick={(e) => handleCardClick(biz.id, e)}
            className="w-full bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-4 sm:p-5 overflow-hidden flex flex-col sm:flex-row gap-4 group cursor-pointer text-left font-sans"
        >
            {/* Image Thumbnail Canvas Stage Area Box */}
            <div className="w-full sm:w-44 h-36 sm:h-auto rounded-xl relative bg-black/[0.02] dark:bg-[#0d1117] overflow-hidden shrink-0 select-none">
                {hasValidImage ? (
                    <img
                        alt={biz.name}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                        src={biz.profile_image_url || biz.image}
                        onError={() => setImgError(true)}
                        loading="lazy"
                    />
                ) : (
                    <EntityCoverFallback category={biz.category === 'other' ? (biz.custom_category || biz.metadata?.custom_category) : biz.category} title={biz.name} kind="business" />
                )}

                {/* Status Badges Overlay System */}
                <div className="absolute top-2 left-2 flex flex-wrap gap-1 z-10 text-[9px] font-black uppercase tracking-wider font-mono">
                    {biz.verified && (
                        <span className="bg-emerald-600/90 text-white backdrop-blur-md px-2 py-0.5 rounded-md flex items-center gap-1 shadow-md">
                            <CheckCircle2 className="w-3 h-3 stroke-[2.5px]" />
                            <span>Verified</span>
                        </span>
                    )}
                    {(biz.cooperative || /co-?op|cooperative|collective|worker-owned/i.test(biz.legal_structure || '')) && (
                        <span className="bg-amber-500/90 text-white backdrop-blur-md px-2 py-0.5 rounded-md flex items-center gap-1 shadow-md">
                            <span className="material-symbols-outlined text-[12px]">diversity_3</span>
                            <span>Co-op</span>
                        </span>
                    )}
                    <span className={cn(
                        "backdrop-blur-md px-2 py-0.5 rounded-md flex items-center gap-1 border shadow-md bg-black/60",
                        biz.open ? 'text-emerald-400 border-emerald-500/20' : 'text-rose-400 border-rose-500/20'
                    )}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", biz.open ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400')} />
                        <span>{biz.open ? 'Open' : 'Closed'}</span>
                    </span>
                </div>

                {/* Star rating float badge overlay */}
                <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-amber-400 backdrop-blur-sm shadow-lg z-10">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                    <span className="font-mono font-black">{biz.rating || "5.0"}</span>
                </div>
            </div>
            {/* Main Details Metadata Section Container */}
            <div className="flex-1 flex flex-col justify-between min-w-0 font-sans">
                <div>
                    <div className="flex items-start justify-between gap-4 select-none">
                        <h3 className="text-xl font-serif font-semibold text-text-primary dark:text-white tracking-tight group-hover:text-primary-container transition-colors truncate">
                            {biz.name}
                        </h3>
                        <span className="shrink-0 px-2 py-0.5 bg-primary-container/10 border border-primary-container/20 text-primary-container text-xs font-black uppercase rounded tracking-wider font-mono">
                            {displayCategory}
                        </span>
                    </div>

                    <p className="text-sm text-text-secondary font-medium leading-snug line-clamp-2 mt-1.5">
                        {biz.description}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary-container/25 bg-primary-container/10 px-2 py-0.5 text-primary-container">
                            <span className="material-symbols-outlined text-[12px]">handshake</span>
                            {biz.legal_structure || 'Community ownership'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-container-low px-2 py-0.5 text-text-secondary">
                            <span className="material-symbols-outlined text-[12px]">favorite</span>
                            {biz.endorsements_count ?? biz.upvotes_count ?? 0} endorsements
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 pt-3 border-t border-black/5 dark:border-white/5 text-xs font-semibold text-text-secondary select-none">
                        {biz.address && (
                            <div className="flex items-center gap-2 truncate" title={biz.address}>
                                <MapPin className="w-4 h-4 text-primary-container shrink-0" />
                                <span className="truncate">{biz.address}</span>
                            </div>
                        )}
                        {biz.hours && (
                            <div className="flex items-center gap-2 truncate" title={biz.hours}>
                                <Clock className="w-4 h-4 text-primary-container shrink-0" />
                                <span className="truncate">{biz.hours}</span>
                            </div>
                        )}
                        {biz.phone && (
                            <div className="flex items-center gap-2 truncate" title={biz.phone}>
                                <Phone className="w-4 h-4 text-primary-container shrink-0" />
                                <span className="truncate font-mono">{biz.phone}</span>
                            </div>
                        )}
                        {biz.website && (
                            <div className="flex items-center gap-2 truncate">
                                <Globe className="w-4 h-4 text-primary-container shrink-0" />
                                <a
                                    href={biz.website.startsWith('http') ? biz.website : `https://${biz.website}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hover:underline text-primary-container truncate font-mono font-bold"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    {biz.website}
                                </a>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Owner Profile Node & Sharing Actions Row */}
                {(() => {
                    const rawHandle = typeof biz.owner === 'string'
                        ? biz.owner
                        : (biz.owner_name || biz.owner?.username || 'community');
                    const ownerHandle = String(rawHandle).trim().replace(/^@/, '');
                    const neighbors = biz.endorsements_count ?? biz.upvotes_count ?? 0;
                    const initial = (
                        biz.owner?.display_name?.[0] ||
                        biz.owner?.first_name?.[0] ||
                        ownerHandle?.[0] ||
                        'C'
                    ).toUpperCase();

                    return (
                        <div className="flex flex-col gap-3 pt-3 mt-4 border-t border-black/5 dark:border-white/5 min-w-0 md:flex-row md:items-center md:justify-between">
                            <UserHoverCard author={biz.owner || biz.user || { name: ownerHandle, username: ownerHandle, avatar: ownerAvatarUrl }}>
                                <div className="flex items-center gap-2.5 min-w-0 cursor-pointer select-none">
                                    <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-primary/15 border border-border text-xs font-bold text-primary select-none">
                                        {ownerAvatarUrl && !ownerImgError ? (
                                            <img
                                                src={ownerAvatarUrl}
                                                alt={ownerHandle}
                                                onError={() => setOwnerImgErrorUrl(ownerAvatarUrl)}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <span>{initial}</span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 min-w-0 text-xs text-text-secondary">
                                        <span className="font-medium text-text-primary truncate">@{ownerHandle}</span>
                                        <span className="shrink-0">•</span>
                                        <span className="shrink-0 whitespace-nowrap">{neighbors} neighbors</span>
                                    </div>
                                </div>
                            </UserHoverCard>

                            <div className="flex w-full flex-wrap items-center gap-2 font-mono text-[10px] uppercase font-black tracking-wider select-none md:w-auto md:justify-end">
                                <button
                                    type="button"
                                    onClick={handleShareClick}
                                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/5 text-text-secondary hover:text-text-primary dark:hover:text-white transition-colors cursor-pointer outline-none"
                                    title="Share Enterprise node"
                                >
                                    <Share2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    data-testid="business-card-contact-btn"
                                    onClick={handleContactClick}
                                    title={`Contact ${biz.name}`}
                                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-primary-container/30 px-2.5 text-primary-container hover:bg-primary-container hover:text-white font-bold text-[10px] transition-all cursor-pointer outline-none font-sans uppercase tracking-normal"
                                >
                                    <Phone className="w-3.5 h-3.5 stroke-[2.5px]" />
                                    <span>Contact</span>
                                </button>
                                <button
                                    type="button"
                                    data-testid="business-card-message-btn"
                                    onClick={handleMessageClick}
                                    disabled={!resolveOwnerHandle()}
                                    title={resolveOwnerHandle() ? `Message @${resolveOwnerHandle()}` : 'No operator handle available'}
                                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-border px-2.5 text-text-secondary hover:text-primary-container font-bold text-[10px] transition-all cursor-pointer outline-none font-sans uppercase tracking-normal disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <MessageSquare className="w-3.5 h-3.5 stroke-[2.5px]" />
                                    <span>Message</span>
                                </button>
                            </div>
                        </div>
                    );
                })()}
            </div>

            <div onClick={(e) => e.stopPropagation()}>
                <BusinessContactModal
                    business={biz}
                    open={contactOpen}
                    onClose={() => setContactOpen(false)}
                />
            </div>

            {toast && (
                <div className="fixed bottom-24 left-1/2 z-[90] -translate-x-1/2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-text-primary shadow-xl">
                    {toast}
                </div>
            )}
        </article>
    );
};
