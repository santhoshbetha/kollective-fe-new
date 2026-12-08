// src/pages/CreateEventPage.jsx
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCreateEvent } from '../../features/events/useEventsFeature';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { ImageUploader } from '../../components/ImageUploader';
import { uploadProfileImageToR2 } from '../../utils/uploadMedia';
import { Calendar as ShadcnCalendar } from '../../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { format } from 'date-fns';
import {
    ArrowLeft,
    Sparkles,
    Calendar as CalendarIcon,
    Clock,
    MapPin,
    Users,
    Rocket,
    UploadCloud,
    X,
    ChevronDown,
    Check,
    Globe,
    Layers,
    Tag,
    Type,
    FileText,
    Target,
    Video
} from 'lucide-react';
import { cn } from "@/lib/utils";

const CATEGORIES = [
    'Music',
    'Business & professional',
    'Community & culture',
    'Performing & visual arts',
    'Film, media, & entertainment',
    'Fitness & Wellness',
    'Technology',
    'Travel & outdoor',
    'Charity & causes',
    'Religion & spirituality',
    'Family & education',
    'Seasonal & holiday',
    "Other"
];

const parseDateString = (str) => {
    if (!str) return undefined;
    const parts = str.split('-');
    if (parts.length !== 3) return undefined;
    const [y, m, d] = parts.map(Number);
    return new Date(y, m - 1, d);
};

const formatDateString = (selectedDate) => {
    if (!selectedDate) return '';
    const yyyy = selectedDate.getFullYear();
    const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const dd = String(selectedDate.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const formatTimeDisplay = (time24) => {
    if (!time24) return '';
    const [hStr, mStr] = time24.split(':');
    if (hStr === undefined || mStr === undefined) return time24;
    let h = parseInt(hStr, 10);
    const m = mStr;
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${m} ${period}`;
};

const TIME_OPTIONS = (() => {
    const options = [];
    for (let h = 0; h < 24; h++) {
        for (let m = 0; m < 60; m += 30) {
            const hh = String(h).padStart(2, '0');
            const mm = String(m).padStart(2, '0');
            const time24 = `${hh}:${mm}`;
            options.push({ value: time24, label: formatTimeDisplay(time24) });
        }
    }
    return options;
})();

const PRESET_COVERS = [
    {
        id: 'cover-1',
        name: 'Tech Auditorium',
        url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80'
    },
    {
        id: 'cover-2',
        name: 'Climate Action',
        url: 'https://images.unsplash.com/photo-1497435334941-8c899ee9e8e9?w=1200&q=80'
    },
    {
        id: 'cover-3',
        name: 'Workshop & Collaboration',
        url: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=1200&q=80'
    },
    {
        id: 'cover-4',
        name: 'Technology Lab',
        url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=1200&q=80'
    }
];
export function CreateEventPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const createEventMutation = useCreateEvent();
    const user = useAuthStore((state) => state.user);

    const memberships = (user?.memberships || []).filter((m) => m?.status === 'active' && m?.organization);

    // Campaign linkage + prefills injected from the Organize campaign workspace
    const campaignId = searchParams.get('campaign_id') || '';
    const requestedScope = (searchParams.get('scope') || '').toLowerCase();
    const initialScope =
        requestedScope === 'country' || requestedScope === 'national'
            ? 'national'
            : ['local', 'state'].includes(requestedScope)
                ? requestedScope
                : 'local';

    // UNIFIED COMPOSABLE STATE CORE
    const [title, setTitle] = useState(searchParams.get('title') || '');
    const [description, setDescription] = useState('');
    const [formatType, setFormatType] = useState('In-Person');
    const [category, setCategory] = useState('Technology');
    const [startDate, setStartDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endDate, setEndDate] = useState('');
    const [endTime, setEndTime] = useState('');
    const [location, setLocation] = useState(searchParams.get('location') || '');
    const [capacity, setCapacity] = useState('');
    const [scope, setScope] = useState(initialScope);
    const [hostId, setHostId] = useState('personal');
    const [coverImage, setCoverImage] = useState(PRESET_COVERS[0].url);
    const [bannerError, setBannerError] = useState(null);
    const [showImagePicker, setShowImagePicker] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    const triggerToast = (msg, type = 'error') => {
        setToastMessage({ msg, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleCreate = async (e) => {
        e.preventDefault();

        if (bannerError) return triggerToast(bannerError);
        if (!title.trim()) return triggerToast('Event title is required.');
        if (!description.trim()) return triggerToast('Event description is required.');
        if (!startDate || !startTime) return triggerToast('Start date and time are required.');
        if (!location.trim()) return triggerToast('Event location is required.');

        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const finalEndDate = endDate || startDate;

        if (startDate < todayStr || (endDate && endDate < todayStr)) {
            return triggerToast('Event date cannot be in the past.');
        }

        if (finalEndDate < startDate) {
            return triggerToast('End date cannot be before start date.');
        }

        if (finalEndDate === startDate && endTime && endTime <= startTime) {
            return triggerToast('End time must be after start time.');
        }

        setIsSubmitting(true);

        try {
            let finalCoverUrl = coverImage;
            if (coverImage && (coverImage.startsWith('data:') || coverImage instanceof File)) {
                finalCoverUrl = await uploadProfileImageToR2(coverImage, 'event');
            }

            const formattedDate = new Date(startDate).toLocaleDateString('en-US', {
                month: 'short', day: 'numeric', year: 'numeric',
            });

            const displayDate = `${new Date(startDate).toLocaleDateString('en-US', {
                weekday: 'long', month: 'short', day: 'numeric',
            })} • ${startTime} ${endTime ? `- \${endTime}` : ''}`;

            let start_time = null;
            try {
                if (startDate && startTime) {
                    start_time = new Date(`${startDate}T${startTime}`).toISOString();
                }
            } catch { start_time = null; }

            let end_time = null;
            try {
                const finalEndDate = endDate || startDate;
                if (finalEndDate && endTime) {
                    end_time = new Date(`${finalEndDate}T${endTime}`).toISOString();
                }
            } catch { end_time = null; }

            const formatMapping = {
                'In-Person': 'in_person',
                'Online': 'online_virtual',
                'Hybrid': 'hybrid',
            };

            const newEvent = {
                title: title.trim(),
                description: description.trim(),
                format: formatType,
                participation_format: formatMapping[formatType] || 'in_person',
                category,
                target_scope: scope === 'national' ? 'country' : scope,
                organization_id: hostId === 'personal' ? null : hostId,
                start_time,
                end_time,
                date: formattedDate,
                displayDate,
                time: `${startTime} ${endTime ? `- \${endTime}` : ''}`,
                location: location.trim(),
                location_name: location.trim(),
                street: location.trim(),
                capacity: capacity ? parseInt(capacity, 10) : null,
                max_participants: capacity ? parseInt(capacity, 10) : null,
                image: finalCoverUrl,
                banner_url: finalCoverUrl,
                cover_image_url: finalCoverUrl,
                image_url: finalCoverUrl,
                metadata: campaignId ? { campaign_id: campaignId } : {},
            };

            createEventMutation.mutate(newEvent, {
                onSuccess: () => {
                    triggerToast('Event successfully launched!', 'success');
                    setTimeout(() => navigate(campaignId ? `/organize/${campaignId}` : '/events'), 1200);
                },
                onError: (err) => {
                    setIsSubmitting(false);
                    triggerToast(err?.message || 'Error occurred while creating event.', 'error');
                }
            });
        } catch (err) {
            console.error('Error during image upload:', err);
            triggerToast('Failed to upload event cover image. Please try again.', 'error');
            setIsSubmitting(false);
        }
    };
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 relative space-y-8 isolate font-sans transition-colors">
            {/* Embedded Floating Toast Notification */}
            {toastMessage && (
                <div className={cn(
                    "fixed top-6 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 animate-in fade-in duration-200",
                    toastMessage.type === 'success' ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                )}>
                    <span>{toastMessage.msg}</span>
                    <button type="button" onClick={() => setToastMessage(null)} className="bg-transparent border-none text-white cursor-pointer ml-2 outline-none">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Top navigation: back + single Close (X) return to Events */}
            <div className="flex items-center justify-between select-none">
                <button
                    type="button"
                    onClick={() => navigate(campaignId ? `/organize/${campaignId}` : '/events')}
                    className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors group cursor-pointer border-none bg-transparent font-mono outline-none"
                >
                    <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1 stroke-[2.5px]" />
                    <span>{campaignId ? 'Back to Campaign' : 'Back to Events'}</span>
                </button>

                <button
                    type="button"
                    onClick={() => navigate(campaignId ? `/organize/${campaignId}` : '/events')}
                    aria-label="Close event creator"
                    title={campaignId ? 'Close and return to campaign' : 'Close and return to Events'}
                    className="p-2.5 rounded-xl border border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40 hover:bg-surface-container-low transition-all cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {/* Headline Header & Cover Image Preview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center border-b border-black/5 dark:border-white/5 pb-8">
                <div className="md:col-span-2 space-y-3 text-left select-none">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container/10 border border-primary-container/20 text-primary-container font-mono font-bold text-[14px] uppercase tracking-widest">
                        <Sparkles className="w-3.5 h-3.5" /> Create New Node Manifest
                    </span>
                    <h2 className="text-3xl font-black tracking-tight text-text-primary dark:text-white">
                        Share Your Event
                    </h2>
                    <p className="text-lg text-text-secondary leading-relaxed max-w-xl font-medium">
                        Bring your community together for shared experiences, common causes, and revolutionary gatherings across the decentralized network feed.
                    </p>
                    {campaignId && (
                        <div className="inline-flex items-center gap-2 rounded-full border border-primary-container/25 bg-primary-container/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-primary-container font-mono">
                            <Target className="w-3.5 h-3.5" />
                            Linked to issue campaign #{campaignId}
                        </div>
                    )}
                </div>

                <div className="w-full max-w-sm mx-auto bg-muted/40 dark:bg-surface-container rounded-2xl p-4 shadow-none dark:shadow-xl flex flex-col gap-3">
                    <div className="flex justify-between items-center text-[14px] font-mono font-bold uppercase tracking-wider text-text-secondary select-none">
                        <span className="flex items-center gap-1.5"><UploadCloud className="w-4 h-4 text-primary-container" /> Aspect Preview</span>
                        <button
                            type="button"
                            onClick={() => setShowImagePicker(!showImagePicker)}
                            className="text-primary-container font-black hover:opacity-85 bg-transparent border-none cursor-pointer outline-none"
                        >
                            {showImagePicker ? 'Close Presets' : 'Templates'}
                        </button>
                    </div>

                    <div className="aspect-video w-full relative rounded-xl overflow-hidden bg-black/[0.02] dark:bg-black/40 border border-black/10 dark:border-white/5 group">
                        <ImageUploader
                            mode="banner"
                            aspectRatio={16 / 9}
                            value={coverImage}
                            onChange={(newImage) => { setCoverImage(newImage); setBannerError(null); }}
                            onImageRemove={() => { setCoverImage(''); setBannerError(null); }}
                            onError={(err) => setBannerError(err)}
                            label="Upload Cover"
                            inputTestId="event-banner-input"
                        />
                    </div>

                    {showImagePicker && (
                        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-black/5 dark:border-white/5 animate-in slide-in-from-top-2 duration-150">
                            {PRESET_COVERS.map((preset) => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => setCoverImage(preset.url)}
                                    className={cn(
                                        "relative aspect-video rounded-lg overflow-hidden border transition-all cursor-pointer group p-0 bg-black/40 outline-none",
                                        coverImage === preset.url ? "border-primary-container ring-1 ring-primary-container" : "border-black/10 dark:border-white/10 hover:border-white/30"
                                    )}
                                >
                                    <img src={preset.url} alt={preset.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                    <span className="absolute bottom-0 inset-x-0 bg-black/70 p-1 text-[9px] text-white truncate text-center font-mono">
                                        {preset.name}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            {/* Master Event Form */}
            <form onSubmit={handleCreate} className="space-y-6 font-sans">
                {/* Scope & posting identity */}
                <section className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-5 text-left">
                    <div className="flex items-center gap-3 pb-3 border-b border-border select-none">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">01</span>
                        <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                            <Layers className="w-4 h-4" />
                        </div>
                        <div>
                            <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground">Scope &amp; Host</h4>
                            <p className="text-sm text-foreground/80 leading-relaxed mt-0.5">Decide who is hosting and how far this event reaches.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none font-mono">
                                Event Scope
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {[
                                    { id: 'local', label: 'Local', desc: 'Neighborhood' },
                                    { id: 'state', label: 'State', desc: 'Statewide' },
                                    { id: 'national', label: 'National', desc: 'Countrywide' },
                                ].map((option) => (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setScope(option.id)}
                                        className={cn(
                                            'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                                            scope === option.id
                                                ? 'border-primary-container bg-primary-container/10 text-text-primary'
                                                : 'border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40'
                                        )}
                                    >
                                        <span className="block text-xs font-black uppercase tracking-wider">{option.label}</span>
                                        <span className="block text-[10px] font-medium opacity-70">{option.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none font-mono">
                                Posting As
                            </label>
                            <div className="relative">
                                <Users className="w-4 h-4 text-text-secondary/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <select
                                    value={hostId}
                                    onChange={(e) => setHostId(e.target.value)}
                                    disabled={memberships.length === 0}
                                    className="w-full appearance-none bg-card border border-border rounded-xl pl-10 pr-4 py-3 text-sm font-semibold text-text-primary focus:border-primary focus:outline-none transition-colors cursor-pointer disabled:opacity-60"
                                >
                                    <option value="personal">
                                        {user?.display_name || user?.name || user?.username || 'My personal profile'} (Individual)
                                    </option>
                                    {memberships.map((m) => (
                                        <option key={m.organization.id} value={m.organization.id}>
                                            {m.organization.name || m.organization.display_name || m.organization.username} (Organization)
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {memberships.length === 0 && (
                                <p className="text-sm text-foreground/80 leading-relaxed/70">
                                    Join or create an organization to publish events on its behalf.
                                </p>
                            )}
                        </div>
                    </div>
                </section>
                {/* Event Details: Title & Description Card */}
                <section className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-5 text-left">
                    <div className="flex items-center gap-3 pb-3 border-b border-border select-none">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">02</span>
                        <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                            <Type className="w-4 h-4" />
                        </div>
                        <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground">Event Details</h4>
                    </div>

                    <div className="space-y-4">
                        {/* Title Input Row */}
                        <div className="space-y-1.5 font-mono text-left">
                            <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none">
                                Event Title <span className="text-primary-container font-black">*</span>
                            </label>
                            <div className="relative">
                                <Type className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary/50" />
                                <input
                                    data-testid="event-title-input"
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    maxLength={100}
                                    className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none transition-colors font-sans font-semibold"
                                    placeholder="e.g. Climate Action Townhall 2026..."
                                    required
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-sm select-none">
                                <span className="font-semibold text-foreground mr-1">Ideas:</span>
                                {['Community Workshop', 'Tech Summit', 'Townhall Gathering', 'Action Rally'].map((chip) => (
                                    <button
                                        key={`title-chip-${chip}`}
                                        type="button"
                                        onClick={() => !title && setTitle(chip)}
                                        className="font-bold px-2 py-0.5 rounded-full bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/5 text-text-secondary hover:text-text-primary dark:hover:text-white hover:border-primary-container cursor-pointer transition-colors outline-none"
                                    >
                                        + {chip}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Description Textarea Row */}
                        <div className="space-y-1.5 font-mono text-left">
                            <div className="flex items-center justify-between select-none">
                                <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground">
                                    Description <span className="text-primary-container font-black">*</span>
                                </label>
                                <div className="flex items-center gap-1">
                                    {[
                                        { label: '+ Agenda', text: '\n\n🗓️ AGENDA:\n• 10:00 AM - Opening Remarks\n• 11:00 AM - Keynote' },
                                        { label: '+ Speakers', text: '\n\n🎙️ SPEAKERS:\n• TBD' },
                                        { label: '+ FAQ', text: '\n\n❓ FAQ:\n• Parking available on-site' }
                                    ].map((tool) => (
                                        <button
                                            key={`desc-tool-${tool.label}`}
                                            type="button"
                                            onClick={() => setDescription((prev) => prev + tool.text)}
                                            className="font-bold px-2 py-0.5 rounded border border-black/10 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.02] text-text-secondary hover:text-text-primary dark:hover:text-white hover:border-primary-container cursor-pointer text-[9px] transition-colors outline-none"
                                        >
                                            {tool.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="relative">
                                <FileText className="absolute left-3.5 top-3.5 w-4 h-4 text-text-secondary/50" />
                                <textarea
                                    data-testid="event-description-input"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={5}
                                    maxLength={2000}
                                    className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-lg text-text-primary focus:border-primary focus:outline-none transition-colors font-sans font-medium resize-none leading-relaxed placeholder:text-text-secondary/30"
                                    placeholder="Describe your event parameters, agenda, topics, speakers, and instructions for attendees..."
                                    required
                                />
                            </div>
                            <div className="flex justify-between items-center text-xs text-muted-foreground select-none">
                                <span>Clear details improve attendee engagement metrics</span>
                                <span className={cn(description.length > 1800 ? "text-amber-500 font-bold" : "")}>{description.length}/2000</span>
                            </div>
                        </div>
                    </div>
                </section>
                {/* Classification & Schedule Split Section Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start font-sans">

                    {/* Classification Grid Card */}
                    <section className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-4 h-full">
                        <div className="flex items-center gap-3 pb-3 border-b border-border select-none">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">03</span>
                            <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                <Sparkles className="w-4 h-4" />
                            </div>
                            <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground text-left">
                                Event Classification
                            </h4>
                        </div>

                        <div className="space-y-4 text-left">
                            {/* Attendance Format Mode Selector */}
                            <div className="space-y-1.5 select-none font-mono">
                                <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground">Event Format</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { id: 'In-Person', label: 'In-Person', icon: MapPin },
                                        { id: 'Online', label: 'Online', icon: Globe },
                                        { id: 'Hybrid', label: 'Hybrid', icon: Layers }
                                    ].map((item) => {
                                        const FormatIcon = item.icon;
                                        const active = formatType === item.id;
                                        return (
                                            <button
                                                key={`format-switch-${item.id}`}
                                                type="button"
                                                onClick={() => setFormatType(item.id)}
                                                className={cn(
                                                    "flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all cursor-pointer text-[14px] font-bold outline-none",
                                                    active
                                                        ? "bg-primary-container/15 border-primary-container text-primary-container shadow-sm shadow-primary-container/10"
                                                        : "bg-background border-black/10 dark:border-white/5 text-text-secondary hover:text-text-primary dark:hover:text-white"
                                                )}
                                            >
                                                <FormatIcon className="w-4 h-4 shrink-0" />
                                                <span>{item.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Dropdown Category popovers */}
                            <div className="space-y-1.5 font-mono">
                                <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none">Category Selection</label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <button
                                            type="button"
                                            data-testid="category-trigger"
                                            className="w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary focus:border-primary transition-colors outline-none text-xs flex items-center justify-between cursor-pointer font-sans font-semibold text-left"
                                        >
                                            <span className="truncate flex items-center gap-2">
                                                <Tag className="w-4 h-4 text-primary-container shrink-0" />
                                                <span className="text-text-primary dark:text-white">{category || "Select category"}</span>
                                            </span>
                                            <ChevronDown className="w-4 h-4 text-text-secondary shrink-0 ml-1" />
                                        </button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64 p-1 border border-input bg-white dark:bg-[#141414] shadow-2xl rounded-2xl max-h-60 overflow-y-auto custom-scrollbar z-50" align="start">
                                        <div className="flex flex-col gap-0.5 p-1 select-none font-sans font-bold">
                                            {CATEGORIES.map((cat) => (
                                                <button
                                                    key={`cat-dropdown-opt-${cat}`}
                                                    type="button"
                                                    onClick={() => setCategory(cat)}
                                                    className={cn(
                                                        "w-full px-3 py-2.5 text-xs text-left rounded-xl transition-all cursor-pointer border-none flex items-center justify-between outline-none",
                                                        category === cat ? "bg-primary-container text-white shadow-sm" : "text-text-primary dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
                                                    )}
                                                >
                                                    <span className="truncate">{cat}</span>
                                                    {category === cat && <Check className="w-3.5 h-3.5 text-white shrink-0 ml-1 stroke-[2.5px]" />}
                                                </button>
                                            ))}
                                        </div>
                                    </PopoverContent>
                                </Popover>
                            </div>
                        </div>
                    </section>
                    {/* Timing Schedules Section Layout Card */}
                    <section className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-4 h-full">
                        <div className="flex items-center gap-3 pb-3 border-b border-border select-none">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">04</span>
                            <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                <CalendarIcon className="w-4 h-4" />
                            </div>
                            <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground text-left">
                                Timing Schedules
                            </h4>
                        </div>

                        <div className="space-y-4 text-left">
                            <div className="grid grid-cols-2 gap-4">
                                {/* Start Date Selector */}
                                <div className="space-y-1.5 font-mono">
                                    <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none">Start Date *</label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="start-date-trigger"
                                                className={cn(
                                                    "w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary focus:border-primary transition-colors outline-none text-xs flex items-center justify-between cursor-pointer font-sans font-semibold text-left",
                                                    !startDate && "text-text-secondary/30"
                                                )}
                                            >
                                                <span className="truncate">
                                                    {startDate ? format(parseDateString(startDate), "PPP") : "Pick start date"}
                                                </span>
                                                <CalendarIcon className="w-4 h-4 text-text-secondary shrink-0 ml-1 opacity-70" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0 border border-input bg-white dark:bg-[#141414] shadow-2xl rounded-2xl z-50" align="start">
                                            <ShadcnCalendar
                                                mode="single"
                                                selected={parseDateString(startDate)}
                                                onSelect={(d) => d && setStartDate(formatDateString(d))}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* Start Time Dropdown */}
                                <div className="space-y-1.5 font-mono">
                                    <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none">Start Time *</label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="start-time-trigger"
                                                className={cn(
                                                    "w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary focus:border-primary transition-colors outline-none text-xs flex items-center justify-between cursor-pointer font-sans font-semibold text-left",
                                                    !startTime && "text-text-secondary/30"
                                                )}
                                            >
                                                <span className="truncate">
                                                    {startTime ? formatTimeDisplay(startTime) : "Pick start time"}
                                                </span>
                                                <Clock className="w-4 h-4 text-text-secondary shrink-0 ml-1 opacity-70" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-44 p-1 border border-input bg-white dark:bg-[#141414] shadow-2xl rounded-2xl max-h-60 overflow-y-auto custom-scrollbar z-50" align="start">
                                            <div className="flex flex-col gap-0.5 select-none font-sans font-bold">
                                                {TIME_OPTIONS.map((t) => (
                                                    <button
                                                        key={`start-time-${t.value}`}
                                                        type="button"
                                                        onClick={() => setStartTime(t.value)}
                                                        className={cn(
                                                            "w-full px-3 py-2 text-xs text-left rounded-xl transition-all cursor-pointer border-none outline-none font-sans font-semibold",
                                                            startTime === t.value ? "bg-primary-container text-white shadow-sm" : "text-text-primary dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
                                                        )}
                                                    >
                                                        {t.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                {/* End Date Selector */}
                                <div className="space-y-1.5 font-mono">
                                    <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none">End Date</label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="end-date-trigger"
                                                className={cn(
                                                    "w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary focus:border-primary transition-colors outline-none text-xs flex items-center justify-between cursor-pointer font-sans font-semibold text-left",
                                                    !endDate && "text-text-secondary/30"
                                                )}
                                            >
                                                <span className="truncate">
                                                    {endDate ? format(parseDateString(endDate), "PPP") : "Pick end date"}
                                                </span>
                                                <CalendarIcon className="w-4 h-4 text-text-secondary shrink-0 ml-1 opacity-70" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0 border border-input bg-white dark:bg-[#141414] shadow-2xl rounded-2xl z-50" align="start">
                                            <ShadcnCalendar
                                                mode="single"
                                                selected={parseDateString(endDate)}
                                                onSelect={(d) => setEndDate(d ? formatDateString(d) : '')}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* End Time Dropdown */}
                                <div className="space-y-1.5 font-mono">
                                    <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground select-none">End Time</label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="end-time-trigger"
                                                className={cn(
                                                    "w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary focus:border-primary transition-colors outline-none text-xs flex items-center justify-between cursor-pointer font-sans font-semibold text-left",
                                                    !endTime && "text-text-secondary/30"
                                                )}
                                            >
                                                <span className="truncate">
                                                    {endTime ? formatTimeDisplay(endTime) : "Pick end time"}
                                                </span>
                                                <Clock className="w-4 h-4 text-text-secondary shrink-0 ml-1 opacity-70" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-44 p-1 border border-input bg-white dark:bg-[#141414] shadow-2xl rounded-2xl max-h-60 overflow-y-auto custom-scrollbar z-50" align="start">
                                            <div className="flex flex-col gap-0.5 select-none font-sans font-bold">
                                                {TIME_OPTIONS.map((t) => (
                                                    <button
                                                        key={`end-time-${t.value}`}
                                                        type="button"
                                                        onClick={() => setEndTime(t.value)}
                                                        className={cn(
                                                            "w-full px-3 py-2 text-xs text-left rounded-xl transition-all cursor-pointer border-none outline-none font-sans font-semibold",
                                                            endTime === t.value ? "bg-primary-container text-white shadow-sm" : "text-text-primary dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
                                                        )}
                                                    >
                                                        {t.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
                {/* 📍 Location Logistics & Seating Capacity Section Card */}
                <section className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-5 text-left">
                    <div className="flex items-center justify-between pb-3 border-b border-border">
                        <div className="flex items-center gap-3 select-none">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">05</span>
                            <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                <Target className="w-4 h-4" />
                            </div>
                            <div>
                                <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground">Location &amp; Capacity</h4>
                                <p className="text-sm text-foreground/80 leading-relaxed mt-0.5">Venue parameters and audience scaling strategy</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                        {/* Venue Destination Text Input Field */}
                        <div className="lg:col-span-2 space-y-2">
                            <div className="flex justify-between items-center select-none font-mono text-[14px] text-text-secondary">
                                <label className="font-extrabold uppercase tracking-wider">Venue Location / Virtual Link *</label>
                                <span className="font-black uppercase tracking-widest">{formatType === 'Online' ? '🌐 Virtual Stream' : '📍 Physical Address'}</span>
                            </div>
                            <div className="relative">
                                {formatType === 'Online' ? (
                                    <Video className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary/50" />
                                ) : (
                                    <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary/50" />
                                )}
                                <input
                                    data-testid="event-location-input"
                                    type="text"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none transition-all font-sans font-medium"
                                    placeholder={formatType === 'Online' ? "https://google.com or active streaming coordinates..." : "e.g. 100 Freedom Way, Main Hall, City Center..."}
                                    required
                                />
                            </div>

                            {/* Interactive Quick Presets Selector Row */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 select-none text-sm">
                                <span className="font-semibold text-foreground mr-1">Quick Presets:</span>
                                {[
                                    { label: 'City Hall Auditorium', val: 'City Hall Main Auditorium, 100 Civic Center Plaza' },
                                    { label: 'Community Center', val: 'Community Center - Room 204' },
                                    { label: 'Google Meet', val: 'https://google.com' }
                                ].map((preset) => (
                                    <button
                                        key={`venue-preset-${preset.label}`}
                                        type="button"
                                        onClick={() => setLocation(preset.val)}
                                        className="font-black px-2.5 py-1 rounded-full bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/5 text-text-secondary hover:text-text-primary dark:hover:text-white hover:border-primary-container cursor-pointer transition-colors outline-none"
                                    >
                                        + {preset.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Capacity Attendance Caps Counter Input */}
                        <div className="space-y-2">
                            <div className="flex justify-between items-center select-none font-mono text-[14px] text-text-secondary">
                                <label className="font-extrabold uppercase tracking-wider">Capacity Strategy</label>
                                <span className="font-black uppercase tracking-widest text-primary-container">{capacity ? `${capacity} RSVPs` : 'Unlimited'}</span>
                            </div>
                            <div className="relative">
                                <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary/50" />
                                <input
                                    data-testid="event-capacity-input"
                                    type="number"
                                    min="1"
                                    value={capacity}
                                    onChange={(e) => setCapacity(e.target.value)}
                                    className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none transition-all font-mono font-bold"
                                    placeholder="Unlimited entries"
                                />
                            </div>

                            {/* Rapid Seating Allotment Switches */}
                            <div className="flex items-center gap-1 pt-1 select-none font-mono text-[9px]">
                                {[
                                    { label: 'Unlimited', val: '' },
                                    { label: '50 Seats', val: '50' },
                                    { label: '200 Seats', val: '200' },
                                    { label: '500+', val: '500' }
                                ].map((capOption) => (
                                    <button
                                        key={`cap-opt-${capOption.label}`}
                                        type="button"
                                        onClick={() => setCapacity(capOption.val)}
                                        className={cn(
                                            "flex-1 font-black py-1.5 rounded border transition-all cursor-pointer text-center outline-none",
                                            capacity === capOption.val
                                                ? "bg-primary-container text-white border-primary-container shadow-md"
                                                : "bg-black/[0.01] dark:bg-white/[0.02] border-black/10 dark:border-white/5 text-text-secondary hover:text-text-primary dark:hover:text-white"
                                        )}
                                    >
                                        {capOption.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>
                {/* 🚀 Master Action Form Controls Bar Row */}
                <div className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-[#141414] border border-black/10 dark:border-white/5 rounded-2xl shadow-xl transition-colors select-none">
                    <p className="text-text-secondary text-md max-w-sm text-center sm:text-left leading-relaxed font-sans font-medium">
                        Please verify all required parameters marked with <span className="text-primary-container font-black">*</span> are logged before deploying item manifest onto feed index tables.
                    </p>
                    <div className="flex items-center gap-3 w-full sm:w-auto font-mono text-xs uppercase font-bold tracking-wider">
                        <button
                            type="button"
                            onClick={() => navigate('/events')}
                            className="flex-1 sm:flex-none px-6 py-3 rounded-xl border border-input text-xs font-black text-text-secondary hover:text-text-primary dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer bg-transparent outline-none"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            data-testid="event-submit-btn"
                            disabled={isSubmitting || createEventMutation.isPending}
                            className={cn(
                                "flex-1 sm:flex-none px-6 py-3 rounded-xl bg-primary-container hover:brightness-105 text-white font-black text-xs shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer border-none crimson-glow outline-none",
                                (isSubmitting || createEventMutation.isPending) && "opacity-40 cursor-not-allowed active:scale-100"
                            )}
                        >
                            <span>{isSubmitting || createEventMutation.isPending ? 'Launching Node...' : 'Launch Event'}</span>
                            <Rocket className="w-3.5 h-3.5 stroke-[2.5px]" />
                        </button>
                    </div>
                </div>
            </form>

            {/* 📝 Copyright Page Footer Signature */}
            <footer className="pt-12 text-center text-xs sm:text-sm font-semibold tracking-wide text-foreground/20 pb-4 font-mono select-none pointer-events-none">
                © {new Date().getFullYear()} Kollective. Built for revolutionary community leadership. All Rights Reserved.
            </footer>
        </div>
    );
}
