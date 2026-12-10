import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToggleEventInterest } from '../../features/events/useEventsFeature';
import { getDisplayLocation } from '../../utils/eventUtils';
import { CategoryGraphic } from '../../components/CategoryGraphic';

const PLACEHOLDER_EVENT_BANNERS = new Set([
    'https://r2.dev',
    'https://r2.dev/',
    'https://media.kollective.app',
    'https://media.kollective.app/',
    '/default-banner-bg.jpg'
]);

const isUsableEventBanner = (url) => {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (['null', 'undefined'].includes(trimmed.toLowerCase())) return false;
    return !PLACEHOLDER_EVENT_BANNERS.has(trimmed);
};

export const EventCard = ({ event, onInterestToggle, isPending, returnTo }) => {
    const defaultToggleInterest = useToggleEventInterest();
    const navigate = useNavigate();
    const [imgError, setImgError] = useState(false);

    const handleOpenEvent = () => {
        navigate(`/events/${event?.id}`, returnTo ? { state: { returnTo } } : undefined);
    };

    const handleInterestClick = (e) => {
        e.stopPropagation();
        if (onInterestToggle) {
            onInterestToggle(event?.id);
        } else if (defaultToggleInterest) {
            defaultToggleInterest(event?.id);
        }
    };

    const isLive = event?.format?.toLowerCase() === 'online' || event?.format?.toLowerCase() === 'live' || event?.isLive;
    const displayLocation = getDisplayLocation(event?.location, event);

    const eventImageUrl = event?.image || event?.cover_image_url || event?.banner_url;
    const hasValidImage = isUsableEventBanner(eventImageUrl) && !imgError;

    return (
        <article
            onClick={handleOpenEvent}
            className="event-card group bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between h-full"
        >
            <div>
                {/* Compact Image Header */}
                <div className="relative h-36 overflow-hidden flex-shrink-0 bg-surface-container-high">
                    {hasValidImage ? (
                        <img
                            alt={event?.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            src={eventImageUrl}
                            onError={() => setImgError(true)}
                        />
                    ) : (
                        <CategoryGraphic category={event?.category} title={event?.title} />
                    )}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
                        {isLive ? (
                            <span className="bg-[#a10836] text-white text-[9px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider animate-pulse shadow">
                                Live Now
                            </span>
                        ) : (
                            <span className="bg-green-600/90 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider backdrop-blur-sm shadow">
                                In-Person
                            </span>
                        )}
                        {event?.category && (
                            <span className="bg-black/60 text-text-secondary text-[9px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider backdrop-blur-md border border-white/10">
                                {event.category}
                            </span>
                        )}
                    </div>
                </div>

                {/* Content Body */}
                <div className="p-4 space-y-2">
                    <h2 className="text-xl font-bold text-text-primary group-hover:text-primary-container transition-colors line-clamp-1 tracking-tight">
                        {event?.title}
                    </h2>

                    {/* Metadata */}
                    <div className="space-y-1 text-[16px] text-text-secondary/80">
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-primary-container text-[15px] shrink-0">calendar_today</span>
                            <span className="line-clamp-1 font-medium">{event?.displayDate || event?.date}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-primary-container text-[15px] shrink-0">location_on</span>
                            <span className="line-clamp-1 font-medium">{displayLocation}</span>
                        </div>
                    </div>

                    {event?.description && (
                        <p className="text-[18px] text-text-secondary line-clamp-2 leading-relaxed pt-1">
                            {event?.description}
                        </p>
                    )}
                </div>
            </div>

            {/* Compact Action Footer */}
            <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-border mt-auto">
                <div className="flex items-center gap-2 min-w-0 text-[11px] font-bold text-text-secondary">
                    <span className="inline-flex items-center gap-1 rounded-md bg-surface-container-high px-2 py-1 font-mono">
                        <span className="material-symbols-outlined text-[13px] text-primary-container">groups</span>
                        {event?.attendeesCount ?? event?.participants_count ?? event?.interestedCount ?? 0}
                    </span>
                    <span className="truncate uppercase tracking-wider font-mono text-[9px]">
                        {event?.scope || (event?.target_scope === 'national' || event?.target_scope === 'country' ? 'National' : event?.target_scope === 'state' ? 'State' : 'Local')}
                    </span>
                </div>
                <button
                    onClick={handleInterestClick}
                    disabled={isPending}
                    className={`text-xs font-extrabold px-3 py-1.5 rounded-lg transition-all uppercase tracking-wider border-none cursor-pointer flex items-center gap-1.5 active:scale-95 disabled:opacity-50 ${event?.isInterested
                        ? 'bg-surface-container-high text-text-secondary hover:bg-surface-container-highest'
                        : 'bg-primary-container text-white hover:brightness-110 shadow-md shadow-primary-container/20'
                        }`}
                >
                    <span className="material-symbols-outlined text-[14px]">
                        {event?.isInterested ? 'check' : 'star'}
                    </span>
                    {event?.isInterested ? 'Interested' : 'Interest'}
                </button>
            </div>
        </article>
    );
};



