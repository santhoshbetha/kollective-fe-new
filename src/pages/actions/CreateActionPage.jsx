// src/pages/CreateActionPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateAction } from '../../features/organize/useOrganizeFeature';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { getLocalJurisdictions } from '../../utils/jurisdictionUtils';
import { DatePicker } from '../../components/ui/date-picker';
import { cn } from "@/lib/utils"; // Adjust to your project utility directory location
import { X, Building2, UserRound, Target, Landmark, Users, MessagesSquare } from 'lucide-react';

const ISSUE_CATEGORIES = [
    'Infrastructure & Transit',
    'Education',
    'Healthcare',
    'Environment & Water',
    'Housing',
    'Local Economy & Co-Ops',
    'Civic Transparency',
];

export function CreateActionPage() {
    const navigate = useNavigate();
    const createActionMutation = useCreateAction();
    const currentUser = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const isOrgActive = activeAccount?.type === 'organization';
    const memberships = (currentUser?.memberships || []).filter((m) => m?.status === 'active' && m?.organization);
    const localJurisdictions = getLocalJurisdictions(currentUser);

    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        type: 'Protest',
        title: '',
        description: '',
        issueCategory: 'Civic Transparency',
        demand: '',
        scope: 'local',
        targetOfficial: '',
        supporterGoal: '100',
        civicDiscussion: true,
        hostId: isOrgActive ? String(activeAccount.id) : 'personal',
        format: 'In-Person',
        venue: '',
        address: '',
        meetingLink: '',
        date: '',
        time: '',
    });

    const [errors, setErrors] = useState({});

    const handleInputChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors((prev) => ({ ...prev, [field]: null }));
        }
    };

    const handleNextStep = () => {
        const newErrors = {};
        if (!formData.title.trim()) {
            newErrors.title = 'Action title is required';
        }
        if (!formData.description.trim()) {
            newErrors.description = 'Core objective is required';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setStep(2);
    };

    const handlePrevStep = () => {
        setStep(1);
    };

    const handleLaunch = () => {
        const newErrors = {};
        if (formData.format === 'In-Person') {
            if (!formData.venue.trim()) {
                newErrors.venue = 'Venue name is required';
            }
            if (!formData.address.trim()) {
                newErrors.address = 'Full address is required';
            }
        } else {
            if (!formData.meetingLink.trim()) {
                newErrors.meetingLink = 'Meeting link is required';
            }
        }

        if (!formData.date) {
            newErrors.date = 'Date is required';
        }
        if (!formData.time) {
            newErrors.time = 'Start time is required';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        // 🚀 STABILITY FIX: Safe fallback data computation matrix to shield against cross-browser ISO crashes
        let formattedTime = 'TBD';
        let isoStartTime = null;
        let isoEndTime = null;
        if (formData.date && formData.time) {
            try {
                const dateObj = new Date(`${formData.date}T${formData.time}`);
                if (!isNaN(dateObj.getTime())) {
                    const options = { month: 'short', day: 'numeric' };
                    const dateStr = dateObj.toLocaleDateString('en-US', options);
                    const timeStr = dateObj.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true,
                    });
                    formattedTime = `${dateStr.toUpperCase()} • ${timeStr}`;
                    isoStartTime = dateObj.toISOString();
                    const endDateObj = new Date(dateObj.getTime() + 2 * 60 * 60 * 1000);
                    isoEndTime = endDateObj.toISOString();
                }
            } catch (e) {
                console.error("Failed to compile date time snapshot string parameters:", e);
                formattedTime = `${formData.date} @ ${formData.time}`;
            }
        }

        const actionLocation =
            formData.format === 'In-Person'
                ? `${formData.venue}, ${formData.address || ''}`.trim().replace(/,\$/, '')
                : 'Virtual Meeting Space';

        const category = formData.type.toLowerCase().replace(/\s+/g, '_');
        const participationFormat = formData.format === 'In-Person' ? 'in_person' : 'online_virtual';

        createActionMutation.mutate({
            type: formData.type,
            category: category,
            title: formData.title.trim(),
            name: formData.title.trim(),
            description: formData.description.trim(),
            demand: (formData.demand || formData.description).trim(),
            issue_category: formData.issueCategory,
            supporter_goal: parseInt(formData.supporterGoal, 10) || 100,
            target_official: formData.targetOfficial.trim(),
            civic_discussion: formData.civicDiscussion,
            organization_id: formData.hostId !== 'personal' ? formData.hostId : undefined,
            metadata: {
                issue_category: formData.issueCategory,
                supporter_goal: parseInt(formData.supporterGoal, 10) || 100,
                demand: (formData.demand || formData.description).trim(),
                target_official: formData.targetOfficial.trim(),
                civic_discussion: formData.civicDiscussion,
                scope: formData.scope,
            },
            format: formData.format,
            participation_format: participationFormat,
            venue: formData.venue.trim(),
            location_name: formData.venue.trim(),
            address: formData.address.trim(),
            street: formData.address.trim() || formData.venue.trim(),
            location: actionLocation,
            meetingLink: formData.meetingLink.trim(),
            location_url: formData.meetingLink.trim(),
            date: formData.date,
            time: formattedTime,
            start_time: isoStartTime,
            end_time: isoEndTime,
            scope: formData.scope,
            target_scope: formData.scope === 'national' ? 'country' : formData.scope,
            latitude: currentUser?.latitude || 30.2672,
            longitude: currentUser?.longitude || -97.7431,
            origin_state: currentUser?.state || currentUser?.origin_state || 'TX',
            city_name: currentUser?.city_name || 'Austin',
            origin_country: currentUser?.country || 'US'
        }, {
            onSuccess: () => {
                navigate('/organize');
            },
            onError: (err) => {
                console.error("Failed to launch action:", err);
                setErrors((prev) => ({
                    ...prev,
                    server: err.message || "Failed to initiate action onto backend."
                }));
            }
        });
    };
    return (
        <div className="max-w-[1280px] mx-auto px-4 md:px-0 text-left">
            {/* Navigation Breadcrumb / Back button */}
            <div className="mb-6 flex items-center justify-between select-none">
                <button
                    type="button"
                    onClick={() => navigate('/organize')}
                    className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-all text-sm font-semibold bg-transparent border-none cursor-pointer outline-none font-sans"
                >
                    <span className="material-symbols-outlined text-base">arrow_back</span>
                    Back to Organize
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/organize')}
                    aria-label="Close campaign creator"
                    className="p-2 rounded-xl border border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40 transition-all cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Form Column */}
                <div className="lg:col-span-8 flex flex-col gap-8">

                    {/* Step Progress Header Layout Panel */}
                    <div className="flex items-center gap-4 border-b border-white/5 pb-6 select-none">
                        <div className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center font-bold font-mono transition-all text-sm",
                            step === 1 ? "bg-primary-container text-white crimson-glow" : "bg-white/[0.04] text-text-secondary"
                        )}>
                            1
                        </div>
                        <div className="h-[2px] w-12 bg-white/5"></div>
                        <div className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center font-bold font-mono transition-all text-sm",
                            step === 2 ? "bg-primary-container text-white crimson-glow" : "bg-white/[0.04] text-text-secondary"
                        )}>
                            2
                        </div>

                        <div className="ml-auto text-right">
                            <h1 className="font-headline-md text-xl md:text-2xl font-black text-white tracking-tight">
                                Start an Issue Campaign
                            </h1>
                            <p className="text-text-secondary text-xs font-mono uppercase tracking-wider mt-0.5">
                                Step {step} of 2: {step === 1 ? 'Core Issue & Demand' : 'Targeting, Logistics & Momentum'}
                            </p>
                        </div>
                    </div>

                    {/* Form Panel Wrapper Card */}
                    <div className="bg-[#141414] p-6 md:p-8 rounded-2xl border border-white/10 shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-3xl pointer-events-none"></div>

                        {/* Step 1 Core Metadata Selection Fields */}
                        {step === 1 && (
                            <div className="space-y-8 animate-in fade-in duration-200">
                                <div>
                                    <h2 className="font-headline-md text-lg md:text-xl font-bold text-white mb-6 uppercase tracking-wider font-mono select-none">
                                        Select Action Type
                                    </h2>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 select-none">
                                        {[
                                            { type: 'Protest', testId: 'action-type-protest', icon: 'campaign', desc: 'Direct mobilization in public spaces to demand systemic change.' },
                                            { type: 'Town Hall', testId: 'action-type-town-hall', icon: 'groups', desc: 'Open forum for community discussion and direct representative engagement.' },
                                            { type: 'Rally', testId: 'action-type-rally', icon: 'diversity_3', desc: 'A mass gathering to build momentum and show solidarity for a cause.' },
                                            { type: 'Meeting', testId: 'action-type-meeting', icon: 'handshake', desc: 'Strategic coordination or policy discussion among coalition members.' }
                                        ].map((item) => (
                                            <label key={item.type} data-testid={item.testId} className="relative group cursor-pointer block">
                                                <input
                                                    checked={formData.type === item.type}
                                                    onChange={() => handleInputChange('type', item.type)}
                                                    className="peer sr-only"
                                                    name="action_type"
                                                    type="radio"
                                                />
                                                <div className="p-5 rounded-xl border border-white/5 dark:bg-[#0d1117] hover:bg-white/[0.01] transition-all group-hover:border-primary-container/30 peer-checked:border-primary-container peer-checked:bg-primary-container/10 h-full">
                                                    <div className="flex items-center gap-3 mb-2">
                                                        <span className="material-symbols-outlined text-primary-container">{item.icon}</span>
                                                        <h3 className="font-black dark:text-white text-base tracking-tight font-mono">{item.type}</h3>
                                                    </div>
                                                    <p className="text-xs text-text-secondary leading-relaxed font-sans font-normal">{item.desc}</p>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <div className="space-y-6">
                                    <div>
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">Action Title</label>
                                        <input
                                            data-testid="action-title-input"
                                            className={cn(
                                                "w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-medium",
                                                errors.title ? 'border-red-500' : 'border-black/10 dark:border-white/10'
                                            )}
                                            placeholder="e.g. Climate Justice Mobilization"
                                            type="text"
                                            value={formData.title}
                                            onChange={(e) => handleInputChange('title', e.target.value)}
                                        />
                                        {errors.title && <p data-testid="title-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.title}</p>}
                                    </div>

                                    <div>
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">Core Objective</label>
                                        <textarea
                                            data-testid="action-description-input"
                                            className={cn(
                                                "w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-normal min-h-[120px] h-32 resize-none",
                                                errors.description ? 'border-red-500' : 'border-black/10 dark:border-white/10'
                                            )}
                                            placeholder="Describe the primary goal of this collective action?..."
                                            rows="4"
                                            value={formData.description}
                                            onChange={(e) => handleInputChange('description', e.target.value)}
                                        />
                                        {errors.description && <p data-testid="description-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.description}</p>}
                                    </div>

                                    {/* Issue classification chips */}
                                    <div>
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                            Issue Category
                                        </label>
                                        <div className="flex flex-wrap gap-1.5" data-testid="issue-category-chips">
                                            {ISSUE_CATEGORIES.map((category) => (
                                                <button
                                                    key={category}
                                                    type="button"
                                                    data-testid={`issue-category-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                                                    onClick={() => handleInputChange('issueCategory', category)}
                                                    className={cn(
                                                        'rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer',
                                                        formData.issueCategory === category
                                                            ? 'border-primary-container/40 bg-primary-container/15 text-primary-container'
                                                            : 'border-border bg-surface-container-low text-text-secondary hover:text-text-primary hover:border-primary-container/30'
                                                    )}
                                                >
                                                    {category}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Concrete civic demand */}
                                    <div>
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                            The Concrete Demand
                                        </label>
                                        <textarea
                                            data-testid="action-demand-input"
                                            className="w-full bg-white dark:bg-[#0d1117] border border-black/10 dark:border-white/10 rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-normal min-h-[96px] resize-none"
                                            placeholder="What must change, who decides it, and by when? e.g. Restore funding for the Eastside bus line in the FY27 city budget."
                                            rows="3"
                                            value={formData.demand}
                                            onChange={(e) => handleInputChange('demand', e.target.value)}
                                        />
                                        <p className="mt-1.5 text-[11px] text-text-secondary/70 font-medium">
                                            A clear demand makes a campaign winnable and easy to support.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 2 Content Layout */}
                        {step === 2 && (
                            <div className="space-y-8 animate-in fade-in duration-200">
                                {/* Jurisdiction & multi-constituency targeting */}
                                <div className="rounded-2xl border border-border bg-surface-container-low p-5 space-y-5">
                                    <div className="flex items-center gap-2 pb-3 border-b border-border select-none">
                                        <div className="w-8 h-8 rounded-xl bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                            <Landmark className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-text-primary text-sm uppercase tracking-wider font-mono">
                                                Jurisdiction Target
                                            </h3>
                                            <p className="text-[11px] text-text-secondary font-medium">
                                                Choose who this campaign is aimed at, from your block to the nation.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 select-none">
                                        {[
                                            { id: 'local', label: 'Local', desc: 'Neighborhood / district' },
                                            { id: 'state', label: 'State', desc: 'Statewide' },
                                            { id: 'national', label: 'National', desc: 'Countrywide' },
                                        ].map((option) => (
                                            <button
                                                key={option.id}
                                                type="button"
                                                data-testid={`campaign-scope-${option.id}`}
                                                onClick={() => handleInputChange('scope', option.id)}
                                                className={cn(
                                                    'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                                                    formData.scope === option.id
                                                        ? 'border-primary-container bg-primary-container/10 text-text-primary'
                                                        : 'border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40'
                                                )}
                                            >
                                                <span className="block text-xs font-black uppercase tracking-wider">{option.label}</span>
                                                <span className="block text-[10px] font-medium opacity-70">{option.desc}</span>
                                            </button>
                                        ))}
                                    </div>

                                    {formData.scope === 'local' && localJurisdictions.items.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-text-secondary font-mono">
                                                Auto-attached constituencies
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {localJurisdictions.items.map((item) => (
                                                    <span
                                                        key={item.key}
                                                        className="inline-flex items-center gap-1.5 rounded-full border border-primary-container/25 bg-primary-container/10 px-2.5 py-1 text-[10px] font-bold text-primary-container"
                                                    >
                                                        <Target className="w-3 h-3" />
                                                        {item.label}: {item.value}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                            Target Official or Body <span className="opacity-50 normal-case tracking-normal">(optional)</span>
                                        </label>
                                        <input
                                            data-testid="action-target-official-input"
                                            className="w-full bg-white dark:bg-[#0d1117] border border-black/10 dark:border-white/10 rounded-xl px-4 py-3 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm font-medium"
                                            placeholder="e.g. City Council Transportation Committee"
                                            type="text"
                                            value={formData.targetOfficial}
                                            onChange={(e) => handleInputChange('targetOfficial', e.target.value)}
                                        />
                                    </div>
                                </div>

                                {/* Organizer identity & momentum goal */}
                                <div className="rounded-2xl border border-border bg-surface-container-low p-5 space-y-5">
                                    <div className="flex items-center gap-2 pb-3 border-b border-border select-none">
                                        <div className="w-8 h-8 rounded-xl bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                            <Users className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-text-primary text-sm uppercase tracking-wider font-mono">
                                                Organizer &amp; Momentum
                                            </h3>
                                            <p className="text-[11px] text-text-secondary font-medium">
                                                Set the public attribution and the supporter milestone.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider font-mono select-none">
                                            Posting As
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                data-testid="host-identity-personal"
                                                onClick={() => handleInputChange('hostId', 'personal')}
                                                className={cn(
                                                    'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                                                    formData.hostId === 'personal'
                                                        ? 'border-primary-container bg-primary-container/10 text-text-primary'
                                                        : 'border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40'
                                                )}
                                            >
                                                <UserRound className="w-4 h-4 shrink-0 text-primary-container" />
                                                <span className="min-w-0">
                                                    <span className="block text-xs font-black uppercase tracking-wider truncate">
                                                        {currentUser?.display_name || currentUser?.name || currentUser?.username || 'My profile'}
                                                    </span>
                                                    <span className="block text-[10px] font-medium opacity-70">Individual</span>
                                                </span>
                                            </button>
                                            {memberships.map((m) => (
                                                <button
                                                    key={m.organization.id}
                                                    type="button"
                                                    data-testid={`host-identity-org-${m.organization.id}`}
                                                    onClick={() => handleInputChange('hostId', String(m.organization.id))}
                                                    className={cn(
                                                        'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                                                        formData.hostId === String(m.organization.id)
                                                            ? 'border-primary-container bg-primary-container/10 text-text-primary'
                                                            : 'border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40'
                                                    )}
                                                >
                                                    <Building2 className="w-4 h-4 shrink-0 text-primary-container" />
                                                    <span className="min-w-0">
                                                        <span className="block text-xs font-black uppercase tracking-wider truncate">
                                                            {m.organization.name || m.organization.display_name || m.organization.username}
                                                        </span>
                                                        <span className="block text-[10px] font-medium opacity-70">Organization</span>
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                                Supporter Goal
                                            </label>
                                            <div className="relative">
                                                <Target className="w-4 h-4 text-text-secondary/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                <input
                                                    data-testid="supporter-goal-input"
                                                    type="number"
                                                    min="10"
                                                    step="10"
                                                    className="w-full bg-white dark:bg-[#0d1117] border border-black/10 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-mono text-sm font-bold"
                                                    value={formData.supporterGoal}
                                                    onChange={(e) => handleInputChange('supporterGoal', e.target.value)}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                                Civic Discussion
                                            </label>
                                            <button
                                                type="button"
                                                data-testid="civic-discussion-toggle"
                                                onClick={() => handleInputChange('civicDiscussion', !formData.civicDiscussion)}
                                                className={cn(
                                                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-3 transition-all cursor-pointer text-left',
                                                    formData.civicDiscussion
                                                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                        : 'border-border bg-card text-text-secondary'
                                                )}
                                            >
                                                <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider font-mono">
                                                    <MessagesSquare className="w-4 h-4" />
                                                    {formData.civicDiscussion ? 'Assembly enabled' : 'Assembly off'}
                                                </span>
                                                <span className={cn(
                                                    'relative h-5 w-9 rounded-full transition-colors shrink-0',
                                                    formData.civicDiscussion ? 'bg-emerald-500' : 'bg-border'
                                                )}>
                                                    <span className={cn(
                                                        'absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all',
                                                        formData.civicDiscussion ? 'left-[1.15rem]' : 'left-0.5'
                                                    )} />
                                                </span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="font-headline-md text-lg md:text-xl font-bold text-text-primary dark:text-white mb-6 uppercase tracking-wider font-mono select-none">Location &amp; Logistics</h2>

                                    {/* Format Toggle Switch */}
                                    <div className="mb-6 select-none font-mono">
                                        <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-3">Participation Format</label>
                                        <div className="flex p-1 bg-black/[0.02] dark:bg-[#0d1117] rounded-xl border border-black/10 dark:border-white/10 w-fit">
                                            <button
                                                type="button"
                                                data-testid="format-in-person-btn"
                                                onClick={() => handleInputChange('format', 'In-Person')}
                                                className={cn("px-6 py-2 rounded-lg font-bold text-xs transition-all border-none cursor-pointer outline-none", formData.format === 'In-Person' ? "bg-primary-container text-white crimson-glow" : "text-text-secondary hover:text-text-primary dark:hover:text-white")}
                                            >
                                                In-Person
                                            </button>
                                            <button
                                                type="button"
                                                data-testid="format-online-btn"
                                                onClick={() => handleInputChange('format', 'Online')}
                                                className={cn("px-6 py-2 rounded-lg font-bold text-xs transition-all border-none cursor-pointer outline-none", formData.format === 'Online' ? "bg-primary-container text-white crimson-glow" : "text-text-secondary hover:text-text-primary dark:hover:text-white")}
                                            >
                                                Online/Virtual
                                            </button>
                                        </div>
                                    </div>

                                    {/* Format Conditional Inputs */}
                                    {formData.format === 'In-Person' ? (
                                        <div className="space-y-6 animate-in fade-in duration-200">
                                            <div>
                                                <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">Venue Name</label>
                                                <input
                                                    data-testid="venue-input"
                                                    className={cn("w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-medium", errors.venue ? 'border-red-500' : 'border-black/10 dark:border-white/10')}
                                                    placeholder="e.g. City Hall Plaza"
                                                    type="text"
                                                    value={formData.venue}
                                                    onChange={(e) => handleInputChange('venue', e.target.value)}
                                                />
                                                {errors.venue && <p data-testid="venue-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.venue}</p>}
                                            </div>
                                            <div>
                                                <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">Full Address</label>
                                                <input
                                                    data-testid="address-input"
                                                    className={cn("w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-medium", errors.address ? 'border-red-500' : 'border-black/10 dark:border-white/10')}
                                                    placeholder="Street, City, State, ZIP"
                                                    type="text"
                                                    value={formData.address}
                                                    onChange={(e) => handleInputChange('address', e.target.value)}
                                                />
                                                {errors.address && <p data-testid="address-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.address}</p>}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-6 animate-in fade-in duration-200">
                                            <div>
                                                <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">Meeting Link (Secure)</label>
                                                <input
                                                    data-testid="meeting-link-input"
                                                    className={cn("w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-medium", errors.meetingLink ? 'border-red-500' : 'border-black/10 dark:border-white/10')}
                                                    placeholder="https://zoom.us..."
                                                    type="url"
                                                    value={formData.meetingLink}
                                                    onChange={(e) => handleInputChange('meetingLink', e.target.value)}
                                                />
                                                {errors.meetingLink && <p data-testid="meeting-link-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.meetingLink}</p>}
                                            </div>
                                            <div className="p-4 rounded-xl bg-primary-container/[0.02] border border-primary-container/20 flex gap-3 text-xs select-none">
                                                <span className="material-symbols-outlined text-primary-container text-base">shield_person</span>
                                                <p className="text-text-secondary leading-relaxed font-sans font-medium">Links are only shared securely with verified coalition members after RSVP action confirmation.</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Date & Time shared fields block */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">Date</label>
                                            <DatePicker
                                                data-testid="action-date-picker"
                                                value={formData.date}
                                                onChange={(val) => handleInputChange('date', val)}
                                                className={errors.date ? 'border-red-500' : 'border-black/10 dark:border-white/10'}
                                                placeholder="Select date"
                                            />
                                            {errors.date && <p data-testid="date-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.date}</p>}
                                        </div>
                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">Start Time</label>
                                            <input
                                                data-testid="action-time-input"
                                                className={cn("w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-3.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all font-sans text-sm md:text-base font-mono font-medium", errors.time ? 'border-red-500' : 'border-black/10 dark:border-white/10')}
                                                type="time"
                                                value={formData.time}
                                                onChange={(e) => handleInputChange('time', e.target.value)}
                                            />
                                            {errors.time && <p data-testid="time-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.time}</p>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {errors.server && (
                            <div className="mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                                <p data-testid="server-error" className="text-red-400 font-mono text-xs select-none uppercase tracking-wide">
                                    {errors.server}
                                </p>
                            </div>
                        )}

                        {/* Navigation buttons */}
                        <div className="mt-12 flex justify-between items-center border-t border-white/10 pt-8 select-none font-mono text-xs">
                            {step === 2 ? (
                                <button
                                    type="button"
                                    data-testid="prev-step-btn"
                                    onClick={handlePrevStep}
                                    className="flex items-center gap-2 text-text-secondary hover:text-white font-bold bg-transparent border-none cursor-pointer transition-all outline-none font-sans"
                                >
                                    <span className="material-symbols-outlined text-base">arrow_back</span>
                                    Back
                                </button>
                            ) : (
                                <div />
                            )}

                            {step === 1 ? (
                                <button
                                    type="button"
                                    data-testid="next-step-btn"
                                    onClick={handleNextStep}
                                    className="flex items-center gap-2 bg-primary-container text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-primary-container/20 hover:scale-102 active:scale-95 transition-all cursor-pointer border-none font-sans"
                                >
                                    Next Step
                                    <span className="material-symbols-outlined text-base">arrow_forward</span>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    data-testid="launch-action-btn"
                                    onClick={handleLaunch}
                                    className="flex items-center gap-2 bg-secondary text-black px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-secondary/20 hover:scale-102 active:scale-95 transition-all cursor-pointer border-none font-sans"
                                >
                                    Launch Action
                                    <span className="material-symbols-outlined text-base">rocket_launch</span>
                                </button>
                            )}
                        </div>

                    </div>
                </div>

                {/* Live Preview Sidebar Sidebar Column Area */}
                <aside className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24 text-left font-sans">
                    <h3 className="font-bold text-sm md:text-sm text-text-secondary uppercase tracking-widest font-mono select-none">
                        Live Preview
                    </h3>

                    <div className="relative overflow-hidden rounded-2xl bg-[#141414] border border-white/10 shadow-2xl transition-all hover:shadow-primary-container/10">
                        <div className="h-44 relative overflow-hidden bg-black/40 border-b border-white/5 select-none">
                            <img
                                alt="Action Preview"
                                src='data:image/svg+xml;utf8,<svg xmlns="http://w3.org" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" fill="%231a1a1c"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="8" fill="%23444">MOBILIZATION_PREVIEW</text></svg>'
                                crossOrigin="anonymous"
                                className="w-full h-full object-cover opacity-50 grayscale transition-all duration-300"
                                onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://w3.org" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" fill="%231a1a1c"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="8" fill="%23e53e3e">ACCESS_BLOCKED</text></svg>';
                                }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent"></div>
                            <div className="absolute top-4 left-4 font-mono select-none flex flex-wrap gap-1.5">
                                <span className="bg-primary-container text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-white/20 shadow-sm crimson-glow">
                                    {formData.type}
                                </span>
                                <span className="bg-black/60 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-white/20 shadow-sm">
                                    {formData.issueCategory}
                                </span>
                            </div>
                        </div>

                        <div className="p-6">
                            <div className="flex justify-between items-start mb-4 gap-4">
                                <h4 className="font-headline-md text-base md:text-lg font-black text-white leading-snug break-words tracking-tight">
                                    {formData.title.trim() || 'Untitled Action'}
                                </h4>
                                <div className="flex items-center gap-1 text-amber-400 flex-shrink-0 font-mono text-[10px] font-bold uppercase select-none">
                                    <span className="material-symbols-outlined text-sm">verified</span>
                                    <span>Official</span>
                                </div>
                            </div>

                            <p className="text-sm md:text-sm text-text-secondary line-clamp-3 mb-4 leading-relaxed font-normal min-h-[3rem]">
                                {formData.description.trim() || "Your action's core objective will appear here as you define the mission in step 1."}
                            </p>

                            {formData.demand.trim() && (
                                <p className="text-xs text-text-primary/90 mb-4 leading-relaxed border-l-2 border-primary-container/50 pl-3">
                                    <span className="font-mono font-black uppercase tracking-wider text-primary-container text-[10px] block mb-0.5">Demand</span>
                                    {formData.demand.trim()}
                                </p>
                            )}

                            <div className="mb-4 space-y-1 select-none">
                                <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-text-secondary">
                                    <span>{formData.scope === 'national' ? 'National' : formData.scope === 'state' ? 'State' : 'Local'} target</span>
                                    <span className="text-primary-container">{Math.max(1, parseInt(formData.supporterGoal, 10) || 100)} supporters</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                    <div className="h-full w-[8%] bg-primary-container" />
                                </div>
                            </div>

                            <div className="space-y-3 pt-4 border-t border-white/5 font-mono text-xs text-text-secondary select-none">
                                <div className="flex items-center gap-3">
                                    <span className="material-symbols-outlined text-base text-primary-container">calendar_today</span>
                                    <span className="font-semibold uppercase tracking-wide">
                                        {formData.date && formData.time ? (
                                            (() => {
                                                try {
                                                    return new Date(`${formData.date}T${formData.time}`).toLocaleString('en-US', {
                                                        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
                                                    }).toUpperCase();
                                                } catch { return 'INVALID_DATETIME_FORMAT'; }
                                            })()
                                        ) : 'TBD'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="material-symbols-outlined text-base text-primary-container">location_on</span>
                                    <span className="font-semibold uppercase tracking-wide truncate max-w-[180px]">
                                        {formData.format === 'In-Person'
                                            ? formData.venue.trim() || 'Location not set'
                                            : 'Virtual Meeting Space'}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-6 flex items-center justify-between font-mono text-xs">
                                <div className="flex -space-x-2 select-none font-sans">
                                    <div className="w-8 h-8 rounded-full border-2 border-[#141414] dark:bg-[#262626] flex items-center justify-center text-[11px] font-bold dark:text-white uppercase tracking-wider">
                                        JD
                                    </div>
                                    <div className="w-8 h-8 rounded-full border-2 border-[#141414] dark:bg-[#1a1a1a] flex items-center justify-center text-[11px] font-bold text-text-secondary">
                                        +0
                                    </div>
                                </div>
                                <span className="font-bold uppercase text-primary-container tracking-wider text-[11px]">
                                    Initiated by Julian T.
                                </span>
                            </div>
                        </div>

                        <div className="h-1.5 w-full bg-[#262626] overflow-hidden select-none">
                            <div className="h-full bg-primary-container w-1/3 animate-pulse"></div>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#141414] border border-white/5 flex gap-3 text-left">
                        <span className="material-symbols-outlined text-amber-400 text-xl flex-shrink-0 select-none">
                            info
                        </span>
                        <p className="text-xs text-text-secondary leading-relaxed font-sans font-medium">
                            <strong className="text-amber-400 block mb-0.5 font-mono uppercase tracking-wider text-[10px]">Impact Estimation</strong>
                            This action type typically attracts <span className="text-primary-container font-extrabold font-mono">200-500</span> participants within this coalition's regional reach grid.
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
}
