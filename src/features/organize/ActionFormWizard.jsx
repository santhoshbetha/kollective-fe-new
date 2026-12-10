// src/features/organize/ActionFormWizard.jsx
import { useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { getLocalJurisdictions, resolveUserCountry } from '../../utils/jurisdictionUtils';
import { getStatesByCountry } from '../../utils/geoUtils';
import { US_STATES } from '../../utils/eventUtils';
import { ISSUE_CATEGORY_OPTIONS } from '../../utils/categoryUtils';
import { DatePicker } from '../../components/ui/date-picker';
import { ActionTimePicker } from './components/ActionTimePicker';
import { useActionForm } from './hooks/useActionForm';
import { useUnsavedChanges } from '../events/hooks/useUnsavedChanges';
import { UnsavedChangesDialog } from '../events/components/UnsavedChangesDialog';
import { formatActionScheduleRange } from './actionSchedule';
import { cn } from "@/lib/utils";
import { X, Building2, UserRound, Target, Landmark, Users, MessagesSquare } from 'lucide-react';

const ELEVATED_ROLE_NOTE =
    'Nationwide and cross-district targeting is available to scholar, journalist, activist, and organization accounts.';

export function ActionFormWizard({
    mode = 'create',
    initialActionData = null,
    actionId = null,
    returnTo = null,
}) {
    const navigate = useNavigate();
    const routerLocation = useLocation();
    const currentUser = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const isOrgActive = activeAccount?.type === 'organization';
    const memberships = (currentUser?.memberships || []).filter((m) => m?.status === 'active' && m?.organization);
    const localJurisdictions = getLocalJurisdictions(currentUser);
    const isEdit = mode === 'edit';
    const userRole = String(currentUser?.type || 'citizen').toLowerCase();
    const isCitizen = userRole === 'citizen';
    const userCountry = resolveUserCountry(currentUser);
    const stateOptions = getStatesByCountry(userCountry);
    const ownState = currentUser?.state || '';
    const ownStateName = US_STATES[String(ownState).toUpperCase()] || ownState;

    const defaultHostId = isOrgActive ? String(activeAccount.id) : 'personal';
    const creatorGeo = {
        latitude: currentUser?.latitude ?? 30.2672,
        longitude: currentUser?.longitude ?? -97.7431,
        state: currentUser?.state || currentUser?.origin_state || 'TX',
        country: currentUser?.country || 'US',
        city: currentUser?.city_name || 'Austin',
    };

    const {
        form: formData,
        step,
        errors,
        isDirty,
        isSubmitting,
        updateField: handleInputChange,
        goNext: handleNextStep,
        goPrev: handlePrevStep,
        submit,
    } = useActionForm({ mode, initialActionData, actionId, defaultHostId, creatorGeo });

    const backTarget = returnTo || (isEdit ? `/organize/${actionId || initialActionData?.id}` : '/organize');
    const navigateBack = () => navigate(backTarget, { state: routerLocation.state });

    const { isPromptOpen, requestNavigation, keepEditing, discardChanges } = useUnsavedChanges({
        isDirty,
        isSubmitting,
    });

    const previewSchedule = useMemo(
        () =>
            formatActionScheduleRange(
                formData.startDate,
                formData.startTime,
                formData.endDate,
                formData.endTime
            ),
        [formData.startDate, formData.startTime, formData.endDate, formData.endTime]
    );

    const handleLaunch = async () => {
        const result = await submit();
        if (result.ok) navigateBack();
    };
    return (
        <div className="max-w-[1280px] mx-auto px-4 md:px-0 text-left">
            {/* Navigation Breadcrumb / Back button */}
            <div className="mb-6 flex items-center justify-between select-none">
                <button
                    type="button"
                    onClick={() => requestNavigation(navigateBack)}
                    className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-all text-sm font-semibold bg-transparent border-none cursor-pointer outline-none font-sans"
                >
                    <span className="material-symbols-outlined text-base">arrow_back</span>
                    {isEdit ? 'Back to Action' : 'Back to Organize'}
                </button>
                <button
                    type="button"
                    onClick={() => requestNavigation(navigateBack)}
                    aria-label={isEdit ? 'Close action editor' : 'Close campaign creator'}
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
                                {isEdit ? 'Edit Issue Campaign' : 'Start an Issue Campaign'}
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
                                                    <p className="text-sm text-text-secondary leading-relaxed font-sans font-normal">{item.desc}</p>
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
                                            {ISSUE_CATEGORY_OPTIONS.map(({ key, label }) => (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    data-testid={`issue-category-${key}`}
                                                    onClick={() => handleInputChange('issueCategory', key)}
                                                    className={cn(
                                                        'rounded-full border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                                                        formData.issueCategory === key
                                                            ? 'border-primary-container/40 bg-primary-container/15 text-primary-container'
                                                            : 'border-border bg-surface-container-low text-text-secondary hover:text-text-primary hover:border-primary-container/30'
                                                    )}
                                                >
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                        {formData.issueCategory === 'other' && (
                                            <div className="mt-3">
                                                <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                                    Custom Issue Category
                                                </label>
                                                <input
                                                    data-testid="custom-issue-category-input"
                                                    type="text"
                                                    maxLength={40}
                                                    value={formData.customIssueCategory}
                                                    onChange={(e) => handleInputChange('customIssueCategory', e.target.value)}
                                                    placeholder="e.g. Public Library Funding"
                                                    className={cn(
                                                        'w-full bg-white dark:bg-[#0d1117] border rounded-xl px-4 py-2.5 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all text-sm font-medium',
                                                        errors.customIssueCategory ? 'border-red-500' : 'border-black/10 dark:border-white/10'
                                                    )}
                                                />
                                                {errors.customIssueCategory && (
                                                    <p data-testid="custom-issue-category-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none">
                                                        {errors.customIssueCategory}
                                                    </p>
                                                )}
                                            </div>
                                        )}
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
                                        <p className="mt-1.5 text-sm text-text-secondary/70 font-medium">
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
                                            <p className="text-sm text-text-secondary font-medium">
                                                Choose who this campaign is aimed at, from your block to the nation.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 select-none">
                                        {[
                                            { id: 'local', label: 'Local', desc: 'Neighborhood / district' },
                                            { id: 'state', label: 'State', desc: isCitizen ? 'Your state only' : 'Choose a state' },
                                            ...(isCitizen ? [] : [{ id: 'national', label: 'National', desc: 'Countrywide' }]),
                                        ].map((option) => (
                                            <button
                                                key={option.id}
                                                type="button"
                                                data-testid={`campaign-scope-${option.id}`}
                                                onClick={() => handleInputChange('scope', option.id)}
                                                disabled={isEdit}
                                                className={cn(
                                                    'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                                                    formData.scope === option.id
                                                        ? 'border-primary-container bg-primary-container/10 text-text-primary'
                                                        : 'border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40'
                                                )}
                                            >
                                                <span className="block text-xs font-black uppercase tracking-wider">{option.label}</span>
                                                <span className="block text-xs font-medium opacity-70">{option.desc}</span>
                                            </button>
                                        ))}
                                    </div>

                                    {formData.scope === 'state' && (
                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                                Target State / Province
                                            </label>
                                            <select
                                                data-testid="action-target-state-select"
                                                value={formData.targetState || ownStateName || ''}
                                                disabled={isEdit || isCitizen}
                                                onChange={(e) => handleInputChange('targetState', e.target.value)}
                                                className="w-full bg-white dark:bg-[#0d1117] border border-black/10 dark:border-white/10 rounded-xl px-4 py-3 text-text-primary dark:text-white focus:outline-none focus:border-primary-container transition-all text-sm font-semibold cursor-pointer disabled:opacity-60"
                                            >
                                                <option value="">Select state / province</option>
                                                {stateOptions.map((state) => (
                                                    <option key={state} value={state}>{state}</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {formData.scope !== 'local' && !isCitizen && (
                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono select-none">
                                                Target Constituency / District <span className="opacity-50 normal-case tracking-normal">(optional)</span>
                                            </label>
                                            <input
                                                data-testid="action-target-district-input"
                                                type="text"
                                                value={formData.targetDistrict}
                                                onChange={(e) => handleInputChange('targetDistrict', e.target.value)}
                                                placeholder="e.g. State Senate District 12"
                                                className="w-full bg-white dark:bg-[#0d1117] border border-black/10 dark:border-white/10 rounded-xl px-4 py-3 text-text-primary dark:text-white focus:outline-none focus:border-primary-container transition-all text-sm font-medium"
                                            />
                                        </div>
                                    )}

                                    {isCitizen && (
                                        <p data-testid="citizen-targeting-note" className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                                            Citizen accounts can target their own local constituencies or their own state. {ELEVATED_ROLE_NOTE}
                                        </p>
                                    )}

                                    {formData.scope === 'local' && localJurisdictions.items.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-xs font-black uppercase tracking-widest text-text-secondary font-mono">
                                                Auto-attached constituencies
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {localJurisdictions.items.map((item) => (
                                                    <span
                                                        key={item.key}
                                                        className="inline-flex items-center gap-1.5 rounded-full border border-primary-container/25 bg-primary-container/10 px-2.5 py-1 text-xs font-bold text-primary-container"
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
                                            <p className="text-sm text-text-secondary font-medium">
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
                                                disabled={isEdit}
                                                className={cn(
                                                    'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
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
                                                    <span className="block text-xs font-medium opacity-70">Individual</span>
                                                </span>
                                            </button>
                                            {memberships.map((m) => (
                                                <button
                                                    key={m.organization.id}
                                                    type="button"
                                                    data-testid={`host-identity-org-${m.organization.id}`}
                                                    onClick={() => handleInputChange('hostId', String(m.organization.id))}
                                                    disabled={isEdit}
                                                    className={cn(
                                                        'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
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
                                                        <span className="block text-xs font-medium opacity-70">Organization</span>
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
                                                    className="w-full bg-white dark:bg-[#0d1117] border border-black/10 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-text-primary dark:text-white focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all text-sm font-bold"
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
                                                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider font-mono">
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
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">Start Date</label>
                                            <DatePicker
                                                data-testid="action-date-picker"
                                                value={formData.startDate}
                                                onChange={(val) => handleInputChange('startDate', val)}
                                                className={cn(
                                                    'h-auto justify-between rounded-xl px-4 py-3.5 text-sm font-medium bg-white dark:bg-[#0d1117] text-text-primary dark:text-white',
                                                    errors.startDate ? 'border-red-500' : 'border-black/10 dark:border-white/10'
                                                )}
                                                placeholder="Select start date"
                                            />
                                            {errors.startDate && <p data-testid="date-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.startDate}</p>}
                                        </div>
                                        <ActionTimePicker
                                            label="Start Time"
                                            value={formData.startTime}
                                            onChange={(val) => handleInputChange('startTime', val)}
                                            error={errors.startTime}
                                            errorTestId="time-error"
                                            testId="action-time-input"
                                        />
                                        <div>
                                            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider mb-2 font-mono">End Date</label>
                                            <DatePicker
                                                data-testid="action-end-date-picker"
                                                value={formData.endDate}
                                                onChange={(val) => handleInputChange('endDate', val)}
                                                className={cn(
                                                    'h-auto justify-between rounded-xl px-4 py-3.5 text-sm font-medium bg-white dark:bg-[#0d1117] text-text-primary dark:text-white',
                                                    errors.endDate ? 'border-red-500' : 'border-black/10 dark:border-white/10'
                                                )}
                                                placeholder="Select end date"
                                            />
                                            {errors.endDate && <p data-testid="end-date-error" className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none"> {errors.endDate}</p>}
                                        </div>
                                        <ActionTimePicker
                                            label="End Time"
                                            value={formData.endTime}
                                            onChange={(val) => handleInputChange('endTime', val)}
                                            error={errors.endTime}
                                            errorTestId="end-time-error"
                                            testId="action-end-time-input"
                                        />
                                    </div>

                                    {errors.schedule && (
                                        <p data-testid="schedule-error" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-mono font-bold uppercase tracking-wide text-red-400">
                                            {errors.schedule}
                                        </p>
                                    )}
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
                                    data-testid={isEdit ? 'save-action-btn' : 'launch-action-btn'}
                                    onClick={handleLaunch}
                                    disabled={isSubmitting}
                                    className="flex items-center gap-2 bg-secondary text-black px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-secondary/20 hover:scale-102 active:scale-95 transition-all cursor-pointer border-none font-sans disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isEdit ? 'Save Action Updates' : 'Launch Action'}
                                    <span className="material-symbols-outlined text-base">
                                        {isEdit ? 'save' : 'rocket_launch'}
                                    </span>
                                </button>
                            )}
                        </div>

                    </div>
                </div>

                {/* Live Preview Sidebar Sidebar Column Area */}
                <aside className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24 text-left font-sans">
                    <h3 className="font-bold text-base text-text-secondary uppercase tracking-widest font-mono select-none">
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
                                <span className="bg-primary-container text-white text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-white/20 shadow-sm crimson-glow">
                                    {formData.type}
                                </span>
                                <span className="bg-black/60 text-white text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-white/20 shadow-sm">
                                    {formData.issueCategory}
                                </span>
                            </div>
                        </div>

                        <div className="p-6">
                            <div className="flex justify-between items-start mb-4 gap-4">
                                <h4 className="font-headline-md text-base md:text-lg font-black text-white leading-snug break-words tracking-tight">
                                    {formData.title.trim() || 'Untitled Action'}
                                </h4>
                                <div className="flex items-center gap-1 text-amber-400 flex-shrink-0 font-mono text-xs font-bold uppercase select-none">
                                    <span className="material-symbols-outlined text-sm">verified</span>
                                    <span>Official</span>
                                </div>
                            </div>

                            <p className="text-base text-text-secondary line-clamp-3 mb-4 leading-relaxed font-normal min-h-[3rem]">
                                {formData.description.trim() || "Your action's core objective will appear here as you define the mission in step 1."}
                            </p>

                            {formData.demand.trim() && (
                                <p className="text-xs text-text-primary/90 mb-4 leading-relaxed border-l-2 border-primary-container/50 pl-3">
                                    <span className="font-mono font-black uppercase tracking-wider text-primary-container text-xs block mb-0.5">Demand</span>
                                    {formData.demand.trim()}
                                </p>
                            )}

                            <div className="mb-4 space-y-1 select-none">
                                <div className="flex items-center justify-between text-xs font-mono font-bold uppercase tracking-wider text-text-secondary">
                                    <span>{formData.scope === 'national' ? 'National' : formData.scope === 'state' ? 'State' : 'Local'} target</span>
                                    <span className="text-primary-container">{Math.max(1, parseInt(formData.supporterGoal, 10) || 100)} supporters</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                    <div className="h-full w-[8%] bg-primary-container" />
                                </div>
                            </div>

                            <div className="space-y-3 pt-4 border-t border-white/5 font-mono text-sm text-text-secondary select-none">
                                <div className="flex items-center gap-3">
                                    <span className="material-symbols-outlined text-base text-primary-container">calendar_today</span>
                                    <span className="font-semibold uppercase tracking-wide">
                                        {previewSchedule}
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
                                    <div className="w-8 h-8 rounded-full border-2 border-[#141414] dark:bg-[#262626] flex items-center justify-center text-xs font-bold dark:text-white uppercase tracking-wider">
                                        JD
                                    </div>
                                    <div className="w-8 h-8 rounded-full border-2 border-[#141414] dark:bg-[#1a1a1a] flex items-center justify-center text-xs font-bold text-text-secondary">
                                        +0
                                    </div>
                                </div>
                                <span className="font-bold uppercase text-primary-container tracking-wider text-xs">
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
                        <p className="text-sm text-text-secondary leading-relaxed font-sans font-medium">
                            <strong className="text-amber-400 block mb-0.5 font-mono uppercase tracking-wider text-xs">Impact Estimation</strong>
                            This action type typically attracts <span className="text-primary-container font-extrabold font-mono">200-500</span> participants within this coalition's regional reach grid.
                        </p>
                    </div>
                </aside>
            </div>

            <UnsavedChangesDialog
                open={isPromptOpen}
                onKeepEditing={keepEditing}
                onDiscard={discardChanges}
            />
        </div>
    );
}
