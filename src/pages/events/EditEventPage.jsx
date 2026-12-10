// src/pages/events/EditEventPage.jsx
import { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useEventDetailsQuery } from '../../features/events/useEventsFeature';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useEventForm } from '../../features/events/hooks/useEventForm';
import { useUnsavedChanges } from '../../features/events/hooks/useUnsavedChanges';
import { EventBannerPicker } from '../../features/events/components/EventBannerPicker';
import { UnsavedChangesDialog } from '../../features/events/components/UnsavedChangesDialog';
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
    X,
    ChevronDown,
    Check,
    Globe,
    Tag,
    Type,
    FileText,
    AlertCircle,
    Loader2,
    Save,
    Layers
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { EVENT_CATEGORY_OPTIONS, eventLabelFromKey } from '../../utils/categoryUtils';
import { getStatesByCountry } from '../../utils/geoUtils';
import { resolveUserCountry } from '../../utils/jurisdictionUtils';
import { US_STATES } from '../../utils/eventUtils';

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

export function EditEventPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const routerLocation = useLocation();
    const currentUser = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const userRole = String(currentUser?.type || 'citizen').toLowerCase();
    const isCitizen = userRole === 'citizen';
    const ownState = currentUser?.state || '';
    const ownStateName = US_STATES[String(ownState).toUpperCase()] || ownState;
    const stateOptions = getStatesByCountry(resolveUserCountry(currentUser));

    const { event, eventLoading, eventError } = useEventDetailsQuery(id);
    const [toastMessage, setToastMessage] = useState(null);

    const navigateToDetails = () => {
        navigate(`/events/${id}`, { state: routerLocation.state });
    };

    const {
        title,
        setTitle,
        description,
        setDescription,
        formatType,
        setFormatType,
        category,
        setCategory,
        customCategory,
        setCustomCategory,
        startDate,
        setStartDate,
        startTime,
        setStartTime,
        endDate,
        setEndDate,
        endTime,
        setEndTime,
        location,
        setLocation,
        capacity,
        setCapacity,
        scope,
        setScope,
        targetState,
        setTargetState,
        targetDistrict,
        setTargetDistrict,
        bannerPreviewUrl,
        bannerPreset,
        setBannerFile,
        setBannerPreset,
        removeBanner,
        isDirty,
        errors,
        hasAttemptedSubmit,
        isSubmitting,
        submit
    } = useEventForm({ mode: 'edit', initialEventData: event, eventId: id });

    const { isPromptOpen, requestNavigation, keepEditing, discardChanges } = useUnsavedChanges({
        isDirty,
        isSubmitting
    });

    const scheduleError = errors.schedule || '';

    const triggerToast = (msg, type = 'error') => {
        setToastMessage({ msg, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    if (eventLoading) {
        return (
            <div className="py-24 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-10 h-10 rounded-full text-primary-container animate-spin" />
                <p className="text-text-secondary text-sm font-bold uppercase tracking-widest font-mono">
                    Loading event details...
                </p>
            </div>
        );
    }

    if (eventError || !event) {
        return (
            <div className="max-w-md mx-auto py-24 px-4 text-center">
                <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
                <h3 className="font-bold text-text-primary text-xl mb-2">Event Not Found</h3>
                <p className="text-text-secondary text-sm mb-6">
                    The event you are attempting to edit does not exist or has been removed.
                </p>
                <button
                    onClick={() => navigate('/events')}
                    className="px-6 py-2.5 bg-primary-container text-white font-bold rounded-xl text-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer border-none"
                >
                    Return to Events
                </button>
            </div>
        );
    }

    // Authorization check: Only organizer or admin/moderator can edit
    const currentUserId = currentUser?.id || activeAccount?.id;
    const currentUsername = (currentUser?.username || activeAccount?.username || '').toLowerCase();
    const isOrganizer = Boolean(
        (currentUserId && (event.created_by === currentUserId || event.user_id === currentUserId || event.organizer?.id === currentUserId)) ||
        (currentUsername && (
            (typeof event.organizer === 'string' && event.organizer.toLowerCase() === currentUsername) ||
            (event.organizer?.username && event.organizer.username.toLowerCase() === currentUsername) ||
            (event.organizerName && event.organizerName.toLowerCase() === currentUsername)
        )) ||
        currentUser?.is_admin ||
        currentUser?.is_moderator
    );

    if (!isOrganizer) {
        return (
            <div className="max-w-md mx-auto py-24 px-4 text-center animate-in zoom-in-95 duration-200">
                <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                <h3 className="font-bold text-text-primary text-xl mb-2">Authorization Restricted</h3>
                <p className="text-text-secondary text-sm mb-6">
                    Only the event organizer or a platform moderator can modify this event.
                </p>
                <button
                    onClick={navigateToDetails}
                    className="px-6 py-2.5 bg-primary-container text-white font-bold rounded-xl text-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer border-none"
                >
                    View Event Details
                </button>
            </div>
        );
    }

    const handleUpdate = async (e) => {
        e.preventDefault();

        const result = await submit();

        if (result.ok) {
            triggerToast('Event successfully updated!', 'success');
            setTimeout(() => navigateToDetails(), 800);
            return;
        }

        const firstError = result.errors ? Object.values(result.errors)[0] : null;
        if (firstError) triggerToast(firstError, 'error');
        else if (result.message) triggerToast(result.message, 'error');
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

            {/* Back Navigation Row */}
            <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <button
                    type="button"
                    onClick={() => requestNavigation(navigateToDetails)}
                    className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors font-bold text-sm group cursor-pointer border-none bg-transparent"
                >
                    <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                    <span>Back to Event Details</span>
                </button>
                <div className="flex items-center gap-3">
                    <span className="text-xs font-mono uppercase tracking-widest text-text-secondary/60">
                        EVENT_MODIFICATION_PROTOCOL
                    </span>
                    <button
                        type="button"
                        onClick={() => requestNavigation(navigateToDetails)}
                        aria-label="Close event editor"
                        className="p-2 rounded-xl border border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40 transition-all cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Header Title Section */}
            <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-text-primary">
                    Edit Event Details
                </h1>
                <p className="text-sm text-text-secondary mt-1">
                    Update logistics, schedule, and information for your community event.
                </p>
            </div>

            <form onSubmit={handleUpdate} className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left Column: Form Controls */}
                    <div className="lg:col-span-7 space-y-6">
                        {/* Event Title */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-4 bg-surface-container-low">
                            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                <Type className="w-4 h-4 text-primary-container" />
                                <span>Event Title</span>
                            </label>
                            <input
                                type="text"
                                data-testid="event-title-input"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Give your event a clear, descriptive title..."
                                className="w-full bg-surface-container-high/50 border border-white/10 rounded-xl px-4 py-3 text-text-primary placeholder:text-text-secondary/40 text-sm font-medium focus:outline-none focus:border-primary-container transition-all"
                            />
                            {hasAttemptedSubmit && errors.title && (
                                <p className="text-xs font-semibold text-rose-500">{errors.title}</p>
                            )}
                        </div>

                        {/* Format & Category Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Format Selector */}
                            <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-3 bg-surface-container-low">
                                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                    <Globe className="w-4 h-4 text-primary-container" />
                                    <span>Participation Format</span>
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {['In-Person', 'Online', 'Hybrid'].map((fmt) => (
                                        <button
                                            key={fmt}
                                            type="button"
                                            onClick={() => setFormatType(fmt)}
                                            className={cn(
                                                "py-2.5 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                                                formatType === fmt
                                                    ? "bg-primary-container text-white border-primary-container shadow-md shadow-primary-container/20"
                                                    : "bg-surface-container-high/30 hover:bg-surface-container-high/60 text-text-secondary border-white/5"
                                            )}
                                        >
                                            {fmt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Category Selector */}
                            <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-3 bg-surface-container-low">
                                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                    <Tag className="w-4 h-4 text-primary-container" />
                                    <span>Category</span>
                                </label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <button
                                            type="button"
                                            data-testid="category-trigger"
                                            className="w-full flex items-center justify-between bg-surface-container-high/50 border border-white/10 rounded-xl px-4 py-2.5 text-text-primary text-sm font-medium hover:border-white/20 transition-all cursor-pointer"
                                        >
                                            <span className="truncate">{eventLabelFromKey(category) || 'Select category'}</span>
                                            <ChevronDown className="w-4 h-4 text-text-secondary shrink-0" />
                                        </button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64 max-h-60 overflow-y-auto p-1 bg-surface-container-high border border-white/10 rounded-xl shadow-xl z-50">
                                        <div className="space-y-0.5">
                                            {EVENT_CATEGORY_OPTIONS.map(({ key, label }) => (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    data-testid={`event-category-option-${key}`}
                                                    onClick={() => setCategory(key)}
                                                    className={cn(
                                                        "w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer",
                                                        category === key
                                                            ? "bg-primary-container text-white"
                                                            : "text-text-primary hover:bg-white/5"
                                                    )}
                                                >
                                                    <span>{label}</span>
                                                    {category === key && <Check className="w-3.5 h-3.5" />}
                                                </button>
                                            ))}
                                        </div>
                                    </PopoverContent>
                                </Popover>

                                {category === 'other' && (
                                    <div className="space-y-1.5">
                                        <input
                                            data-testid="custom-event-category-input"
                                            type="text"
                                            maxLength={40}
                                            value={customCategory}
                                            onChange={(e) => setCustomCategory(e.target.value)}
                                            placeholder="Custom event category (required)"
                                            className={cn(
                                                "w-full bg-surface-container-high/50 border rounded-xl px-4 py-2.5 text-text-primary text-sm font-medium focus:outline-none focus:border-primary-container transition-all",
                                                hasAttemptedSubmit && errors.customCategory ? "border-rose-500" : "border-white/10"
                                            )}
                                        />
                                        {errors.customCategory && (
                                            <p data-testid="custom-event-category-error" className="text-xs font-semibold text-rose-500">{errors.customCategory}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Scope & Targeting */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-4 bg-surface-container-low">
                            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                <Layers className="w-4 h-4 text-primary-container" />
                                <span>Scope &amp; Targeting</span>
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {[
                                    { id: 'local', label: 'Local' },
                                    { id: 'state', label: 'State' },
                                    ...(isCitizen ? [] : [{ id: 'national', label: 'National' }]),
                                ].map((option) => (
                                    <button
                                        key={option.id}
                                        type="button"
                                        data-testid={`event-scope-${option.id}`}
                                        onClick={() => setScope(option.id)}
                                        className={cn(
                                            "py-2.5 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                                            scope === option.id
                                                ? "bg-primary-container text-white border-primary-container shadow-md shadow-primary-container/20"
                                                : "bg-surface-container-high/30 hover:bg-surface-container-high/60 text-text-secondary border-white/5"
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>

                            {scope === 'state' && (
                                <select
                                    data-testid="event-target-state-select"
                                    value={targetState || ownStateName || ''}
                                    disabled={isCitizen}
                                    onChange={(e) => setTargetState(e.target.value)}
                                    className="w-full bg-surface-container-high/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm font-semibold text-text-primary focus:outline-none focus:border-primary-container cursor-pointer disabled:opacity-60"
                                >
                                    <option value="">Select state / province</option>
                                    {stateOptions.map((state) => (
                                        <option key={state} value={state}>{state}</option>
                                    ))}
                                </select>
                            )}

                            {scope !== 'local' && !isCitizen && (
                                <input
                                    data-testid="event-target-district-input"
                                    type="text"
                                    value={targetDistrict}
                                    onChange={(e) => setTargetDistrict(e.target.value)}
                                    placeholder="Target constituency / district (optional)"
                                    className="w-full bg-surface-container-high/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm font-medium text-text-primary focus:outline-none focus:border-primary-container"
                                />
                            )}

                            {isCitizen && (
                                <p data-testid="event-citizen-targeting-note" className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                                    Citizen accounts can target their own local constituencies or their own state. Nationwide and cross-district targeting is available to scholar, journalist, activist, and organization accounts.
                                </p>
                            )}
                        </div>

                        {/* Timing Matrix (Start & End) */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-4 bg-surface-container-low">
                            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                <Clock className="w-4 h-4 text-primary-container" />
                                <span>Date & Time Scheduling</span>
                            </label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Start Date */}
                                <div className="space-y-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary/70">Start Date</span>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="start-date-trigger"
                                                className="w-full flex items-center justify-between bg-surface-container-high/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-text-primary text-xs font-medium hover:border-white/20 transition-all cursor-pointer"
                                            >
                                                <span>{startDate ? format(parseDateString(startDate), 'PPP') : 'Select Date'}</span>
                                                <CalendarIcon className="w-4 h-4 text-text-secondary shrink-0" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0 bg-surface-container border border-white/10 rounded-xl shadow-xl z-50" align="start">
                                            <ShadcnCalendar
                                                mode="single"
                                                selected={parseDateString(startDate)}
                                                onSelect={(d) => setStartDate(formatDateString(d))}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* Start Time */}
                                <div className="space-y-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary/70">Start Time</span>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="start-time-trigger"
                                                className="w-full flex items-center justify-between bg-surface-container-high/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-text-primary text-xs font-medium hover:border-white/20 transition-all cursor-pointer"
                                            >
                                                <span>{startTime ? formatTimeDisplay(startTime) : 'Select Time'}</span>
                                                <Clock className="w-4 h-4 text-text-secondary shrink-0" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-48 max-h-60 overflow-y-auto p-1 bg-surface-container-high border border-white/10 rounded-xl shadow-xl z-50">
                                            <div className="space-y-0.5">
                                                {TIME_OPTIONS.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => setStartTime(opt.value)}
                                                        className={cn(
                                                            "w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer",
                                                            startTime === opt.value
                                                                ? "bg-primary-container text-white"
                                                                : "text-text-primary hover:bg-white/5"
                                                        )}
                                                    >
                                                        <span>{opt.label}</span>
                                                        {startTime === opt.value && <Check className="w-3.5 h-3.5" />}
                                                    </button>
                                                ))}
                                            </div>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* End Date */}
                                <div className="space-y-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary/70">End Date (Optional)</span>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="end-date-trigger"
                                                className="w-full flex items-center justify-between bg-surface-container-high/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-text-primary text-xs font-medium hover:border-white/20 transition-all cursor-pointer"
                                            >
                                                <span>{endDate ? format(parseDateString(endDate), 'PPP') : 'Same as Start'}</span>
                                                <CalendarIcon className="w-4 h-4 text-text-secondary shrink-0" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0 bg-surface-container border border-white/10 rounded-xl shadow-xl z-50" align="start">
                                            <ShadcnCalendar
                                                mode="single"
                                                selected={parseDateString(endDate)}
                                                onSelect={(d) => setEndDate(formatDateString(d))}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* End Time */}
                                <div className="space-y-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary/70">End Time (Optional)</span>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                data-testid="end-time-trigger"
                                                className="w-full flex items-center justify-between bg-surface-container-high/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-text-primary text-xs font-medium hover:border-white/20 transition-all cursor-pointer"
                                            >
                                                <span>{endTime ? formatTimeDisplay(endTime) : 'None'}</span>
                                                <Clock className="w-4 h-4 text-text-secondary shrink-0" />
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-48 max-h-60 overflow-y-auto p-1 bg-surface-container-high border border-white/10 rounded-xl shadow-xl z-50">
                                            <div className="space-y-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setEndTime('')}
                                                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                                                >
                                                    Clear End Time
                                                </button>
                                                {TIME_OPTIONS.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => setEndTime(opt.value)}
                                                        className={cn(
                                                            "w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer",
                                                            endTime === opt.value
                                                                ? "bg-primary-container text-white"
                                                                : "text-text-primary hover:bg-white/5"
                                                        )}
                                                    >
                                                        <span>{opt.label}</span>
                                                        {endTime === opt.value && <Check className="w-3.5 h-3.5" />}
                                                    </button>
                                                ))}
                                            </div>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            </div>

                            {hasAttemptedSubmit && (errors.startDate || errors.startTime || scheduleError) && (
                                <p
                                    role="alert"
                                    data-testid="event-schedule-error"
                                    className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500"
                                >
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>{errors.startDate || errors.startTime || scheduleError}</span>
                                </p>
                            )}
                        </div>

                        {/* Location and Capacity */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="sm:col-span-2 glass-panel p-6 rounded-2xl border border-white/5 space-y-3 bg-surface-container-low">
                                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                    <MapPin className="w-4 h-4 text-primary-container" />
                                    <span>Location / Address</span>
                                </label>
                                <input
                                    type="text"
                                    data-testid="event-location-input"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="e.g. Austin Public Library or Online URL"
                                    className="w-full bg-surface-container-high/50 border border-white/10 rounded-xl px-4 py-2.5 text-text-primary placeholder:text-text-secondary/40 text-sm font-medium focus:outline-none focus:border-primary-container transition-all"
                                />
                                {hasAttemptedSubmit && errors.location && (
                                    <p className="text-xs font-semibold text-rose-500">{errors.location}</p>
                                )}
                            </div>

                            <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-3 bg-surface-container-low">
                                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                    <Users className="w-4 h-4 text-primary-container" />
                                    <span>Max Capacity</span>
                                </label>
                                <input
                                    type="number"
                                    data-testid="event-capacity-input"
                                    value={capacity}
                                    onChange={(e) => setCapacity(e.target.value)}
                                    placeholder="Optional"
                                    min="1"
                                    className="w-full bg-surface-container-high/50 border border-white/10 rounded-xl px-4 py-2.5 text-text-primary placeholder:text-text-secondary/40 text-sm font-medium focus:outline-none focus:border-primary-container transition-all"
                                />
                            </div>
                        </div>

                        {/* Description */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-3 bg-surface-container-low">
                            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                <FileText className="w-4 h-4 text-primary-container" />
                                <span>Event Description</span>
                            </label>
                            <textarea
                                data-testid="event-description-input"
                                rows={6}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe what attendees can expect, what to bring, and key agenda items..."
                                className="w-full bg-surface-container-high/50 border border-white/10 rounded-xl p-4 text-text-primary placeholder:text-text-secondary/40 text-sm font-medium focus:outline-none focus:border-primary-container transition-all resize-y"
                            />
                            {hasAttemptedSubmit && errors.description && (
                                <p className="text-xs font-semibold text-rose-500">{errors.description}</p>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Visuals & Cover */}
                    <div className="lg:col-span-5 space-y-6">
                        <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-4 bg-surface-container-low">
                            <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-primary-container" />
                                <span>Event Banner Graphic</span>
                            </label>

                            <EventBannerPicker
                                variant="expanded"
                                category={category}
                                title={title || 'Event cover'}
                                previewUrl={bannerPreviewUrl}
                                selectedPresetUrl={bannerPreset}
                                onFileSelect={setBannerFile}
                                onPresetSelect={setBannerPreset}
                                onRemove={removeBanner}
                                inputTestId="event-banner-input"
                            />
                        </div>

                        {/* Submit Action Card */}
                        <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-4 bg-surface-container-low">
                            <button
                                type="submit"
                                data-testid="event-submit-btn"
                                disabled={isSubmitting}
                                className="w-full py-3.5 px-6 rounded-xl bg-primary-container hover:brightness-110 active:scale-95 text-white font-black text-sm tracking-wide uppercase transition-all shadow-xl shadow-primary-container/20 flex items-center justify-center gap-2 cursor-pointer border-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Saving Changes...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        <span>Save Event Updates</span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => requestNavigation(navigateToDetails)}
                                className="w-full py-2.5 px-6 rounded-xl bg-transparent hover:bg-white/5 text-text-secondary hover:text-text-primary font-bold text-xs tracking-wider uppercase transition-all border border-white/10 cursor-pointer"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            <UnsavedChangesDialog
                open={isPromptOpen}
                onKeepEditing={keepEditing}
                onDiscard={discardChanges}
            />
        </div>
    );
}

export default EditEventPage;
