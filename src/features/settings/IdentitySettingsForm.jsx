// src/features/settings/IdentitySettingsForm.jsx
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useStore } from '../../store/useStore';
import { useSwitchAccount } from '../../store/auth/useSwitchAccount';
import { useUpdateUser } from '../profile/useProfileFeature';
import { apiFetch } from '../../api/apiClient';
import { UserAvatar } from '../../components/accounts/UserAvatar';
import { getLocalJurisdictions } from '../../utils/jurisdictionUtils';
import { RoleVerificationForm } from '../verification/RoleVerificationForm';
import {
    useActivateCitizenRole,
    useMyRoleApplicationsQuery,
} from '../verification/useVerificationFeature';
import {
    BadgeCheck,
    Building2,
    Check,
    Loader2,
    MapPin,
    Repeat2,
    Save,
    ShieldCheck,
    UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ROLE_OPTIONS = [
    {
        value: 'citizen',
        label: 'Citizen / Worker',
        description: 'Instant activation. No document upload required.',
        className: 'border-primary-container/25 bg-primary-container/10 text-primary-container',
    },
    {
        value: 'scholar',
        label: 'Scholar / Researcher',
        description: 'Requires institution, links, and credential document review.',
        className: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    },
    {
        value: 'journalist',
        label: 'Independent Journalist',
        description: 'Requires byline links and press credential review.',
        className: 'border-teal-500/25 bg-teal-500/10 text-teal-700 dark:text-teal-300',
    },
    {
        value: 'organization',
        label: 'News Organization',
        description: 'Requires masthead, official domain, and authorization review.',
        className: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    {
        value: 'activist',
        label: 'Frontline Activist',
        description: 'Requires proof of action, campaign, or union review.',
        className: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    },
];

const ROLE_META = {
    citizen: { label: 'Citizen', className: 'bg-blue-500/10 text-blue-500 border-blue-500/25' },
    scholar: { label: 'Scholar', className: 'bg-sky-500/10 text-sky-500 border-sky-500/25' },
    journalist: { label: 'Independent Journalist', className: 'bg-teal-500/10 text-teal-500 border-teal-500/25' },
    activist: { label: 'Frontline Activist', className: 'bg-rose-500/10 text-rose-500 border-rose-500/25' },
    organization: { label: 'News Organization', className: 'bg-amber-500/10 text-amber-500 border-amber-500/25' },
};

const STATUS_TONE = {
    pending: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    approved: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    needs_revision: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    rejected: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

export function IdentitySettingsForm() {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const updateActiveProfile = useAuthStore((state) => state.updateActiveProfile);
    const updateUser = useUpdateUser();
    const switchAccount = useSwitchAccount();
    const citizenMutation = useActivateCitizenRole();
    const { applications, applicationsLoading } = useMyRoleApplicationsQuery();

    const politicalCountry = useStore((state) => state.politicalCountry);
    const districtFederal = useStore((state) => state.districtFederal);
    const districtStateUpper = useStore((state) => state.districtStateUpper);
    const districtStateLower = useStore((state) => state.districtStateLower);
    const userCity = useStore((state) => state.userCity);
    const userState = useStore((state) => state.userState);

    const isOrg = activeAccount?.type === 'organization';
    const entity = isOrg ? activeAccount : user;
    const memberships = (user?.memberships || []).filter((m) => m?.status === 'active' && m?.organization);

    const [displayName, setDisplayName] = useState(entity?.display_name || entity?.name || '');
    const [bio, setBio] = useState(entity?.bio || '');
    const [location, setLocation] = useState(entity?.location || entity?.city_name || '');
    const [status, setStatus] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    const roleKey = isOrg ? 'organization' : String(user?.type || 'citizen').toLowerCase();
    const roleMeta = ROLE_META[roleKey] || ROLE_META.citizen;
    const [selectedRole, setSelectedRole] = useState(roleKey);
    const [showVerification, setShowVerification] = useState(false);

    const latestApplication = applications?.[0] || null;
    const latestForSelectedRole =
        latestApplication && latestApplication.requested_role === selectedRole
            ? latestApplication
            : null;

    const localJurisdictions = useMemo(
        () =>
            getLocalJurisdictions(isOrg ? entity : user, {
                politicalCountry,
                districtFederal,
                districtStateUpper,
                districtStateLower,
                userCity,
                userState,
            }),
        [entity, user, isOrg, politicalCountry, districtFederal, districtStateUpper, districtStateLower, userCity, userState]
    );

    const handleRoleSelect = (roleValue) => {
        setSelectedRole(roleValue);
        setStatus(null);

        if (roleValue === 'citizen') {
            setShowVerification(false);
            citizenMutation.mutate(undefined, {
                onSuccess: () => {
                    updateActiveProfile?.({ type: 'citizen', badge_type: 'ClassicBlue' });
                    setStatus({ type: 'success', text: 'Citizen / Worker role activated instantly.' });
                },
                onError: (error) => {
                    setStatus({ type: 'error', text: error?.message || 'Could not activate citizen role.' });
                },
            });
            return;
        }

        setShowVerification(true);
    };

    const handleSave = async (event) => {
        event.preventDefault();
        setIsSaving(true);
        setStatus(null);

        try {
            if (isOrg) {
                const payload = {
                    name: displayName,
                    display_name: displayName,
                    bio,
                    location,
                    city_name: location,
                };
                await apiFetch('/org-settings/profile', { method: 'PUT', body: JSON.stringify(payload) });
                updateActiveProfile?.(payload);
            } else {
                await updateUser.mutateAsync({
                    display_name: displayName,
                    name: displayName,
                    bio,
                    location,
                    city_name: location,
                });
            }

            setStatus({ type: 'success', text: 'Identity details saved to your civic profile.' });
        } catch (error) {
            setStatus({ type: 'error', text: error?.message || 'Could not save identity details.' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleSwitch = (id) => {
        if (id === (isOrg ? activeAccount?.id : 'personal')) return;
        switchAccount.mutate(id);
    };

    return (
        <div className="space-y-7 text-left animate-in fade-in duration-200">
            <div className="border-b border-border pb-4">
                <h2 className="text-2xl font-black text-text-primary tracking-tight">Profile &amp; Role Identity</h2>
                <p className="text-sm text-text-secondary mt-1">
                    Your civic role, local jurisdictions, verification status, and the identity you post as across Kollective.
                </p>
            </div>

            {status && (
                <div
                    className={cn(
                        'rounded-xl border px-4 py-3 text-sm font-semibold',
                        status.type === 'success'
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'border-rose-500/25 bg-rose-500/10 text-rose-500'
                    )}
                >
                    {status.text}
                </div>
            )}

            {/* Active posting identity + role card */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <div className="flex items-start gap-4">
                        <UserAvatar user={entity} className="w-14 h-14 shrink-0 text-lg font-bold" roundedClassName={isOrg ? 'rounded-xl' : 'rounded-full'} />
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-black text-lg text-text-primary truncate">
                                    {entity?.display_name || entity?.name || entity?.username || 'Your profile'}
                                </h3>
                                <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider', roleMeta.className)}>
                                    <BadgeCheck className="w-3 h-3" />
                                    {roleMeta.label}
                                </span>
                            </div>
                            <p className="text-xs font-mono text-text-secondary mt-1">
                                @{entity?.username || entity?.handle?.replace('@', '') || 'member'}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-xs text-text-secondary">
                                {localJurisdictions.items.length > 0 ? (
                                    localJurisdictions.items.map((item) => (
                                        <span key={item.key} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-container-low px-2 py-1">
                                            <MapPin className="w-3 h-3 text-primary-container shrink-0" />
                                            <span className="text-[9px] font-mono uppercase tracking-wider opacity-70">{item.label}</span>
                                            <span className="font-bold text-text-primary">{item.value}</span>
                                        </span>
                                    ))
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-container-low px-2 py-1">
                                        <MapPin className="w-3.5 h-3.5 text-primary-container" />
                                        Local jurisdictions not set
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => navigate('/settings?tab=profile')}
                        className="mt-4 w-full rounded-xl border border-border bg-surface-container-low px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-text-primary hover:border-primary-container/40 hover:bg-surface-container-high transition-all cursor-pointer"
                    >
                        Edit avatar, banner &amp; full profile
                    </button>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-text-secondary">
                        <Repeat2 className="w-4 h-4 text-primary-container" />
                        Active Posting Identity
                    </div>
                    <div className="mt-3 space-y-2">
                        <button
                            type="button"
                            onClick={() => handleSwitch('personal')}
                            disabled={switchAccount.isPending}
                            className={cn(
                                'w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-60',
                                !isOrg ? 'border-primary-container/40 bg-primary-container/10' : 'border-border hover:bg-surface-container-low'
                            )}
                        >
                            <UserRound className="w-4 h-4 text-primary-container shrink-0" />
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-text-primary truncate">
                                    {user?.display_name || user?.name || user?.username || 'Personal profile'}
                                </p>
                                <p className="text-[10px] text-text-secondary">Individual citizen voice</p>
                            </div>
                            {!isOrg && <Check className="w-4 h-4 text-primary-container shrink-0" />}
                        </button>

                        {memberships.map((membership) => {
                            const org = membership.organization;
                            const active = isOrg && String(activeAccount?.id) === String(org.id);
                            return (
                                <button
                                    key={org.id}
                                    type="button"
                                    onClick={() => handleSwitch(org.id)}
                                    disabled={switchAccount.isPending}
                                    className={cn(
                                        'w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-60',
                                        active ? 'border-amber-500/40 bg-amber-500/10' : 'border-border hover:bg-surface-container-low'
                                    )}
                                >
                                    <Building2 className="w-4 h-4 text-amber-500 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold text-text-primary truncate">{org.name || org.display_name}</p>
                                        <p className="text-[10px] text-text-secondary capitalize">{membership.role || 'Member'} · organization voice</p>
                                    </div>
                                    {active && <Check className="w-4 h-4 text-amber-500 shrink-0" />}
                                </button>
                            );
                        })}
                    </div>
                    {switchAccount.isPending && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-text-secondary">
                            <Loader2 className="w-3 h-3 animate-spin" /> Switching context…
                        </p>
                    )}
                </div>
            </div>

            {/* Role selection + verification status */}
            {!isOrg && (
                <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-primary-container" />
                        <h3 className="text-sm font-black uppercase tracking-wider text-text-primary font-mono">
                            Role &amp; Verification
                        </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {ROLE_OPTIONS.map((option) => {
                            const isSelected = selectedRole === option.value;
                            const isCurrent = roleKey === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => handleRoleSelect(option.value)}
                                    className={cn(
                                        'rounded-xl border p-3 text-left transition-all cursor-pointer',
                                        isSelected
                                            ? 'border-primary-container bg-primary-container/10'
                                            : 'border-border bg-surface-container-low hover:border-primary-container/40'
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-black uppercase tracking-wider text-text-primary">{option.label}</span>
                                        {isCurrent && <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Current</span>}
                                    </div>
                                    <p className="text-[10px] text-text-secondary leading-relaxed mt-1">{option.description}</p>
                                </button>
                            );
                        })}
                    </div>

                    {applicationsLoading ? (
                        <p className="text-xs font-mono text-text-secondary inline-flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading verification status…
                        </p>
                    ) : latestApplication ? (
                        <div className={cn('rounded-xl border px-4 py-3 space-y-1', STATUS_TONE[latestApplication.status] || 'border-border bg-surface-container-low')}>
                            <p className="text-[10px] font-black uppercase tracking-widest font-mono">
                                {latestApplication.status === 'pending' && 'Pending Admin Review'}
                                {latestApplication.status === 'approved' && 'Approved'}
                                {latestApplication.status === 'needs_revision' && 'Needs Revision'}
                                {latestApplication.status === 'rejected' && 'Rejected'}
                                {' · '}
                                {String(latestApplication.requested_role || '').replace(/_/g, ' ')}
                            </p>
                            {latestApplication.admin_notes && (
                                <p className="text-xs font-medium">{latestApplication.admin_notes}</p>
                            )}
                        </div>
                    ) : null}

                    {showVerification && selectedRole !== 'citizen' && (
                        <RoleVerificationForm
                            role={selectedRole}
                            existingApplication={latestForSelectedRole}
                            onSubmitted={() => {
                                setShowVerification(false);
                                setStatus({
                                    type: 'success',
                                    text: 'Verification submitted. Your current badge stays unchanged until admin approval.',
                                });
                            }}
                            onCancel={() => setShowVerification(false)}
                        />
                    )}
                </div>
            )}

            {/* Editable identity fields */}
            <form onSubmit={handleSave} className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                            Display name
                        </label>
                        <input
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm font-semibold text-text-primary outline-none focus:border-primary-container"
                            placeholder="Your public name"
                            maxLength={100}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                            City &amp; local constituencies
                        </label>
                        <input
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm font-semibold text-text-primary outline-none focus:border-primary-container"
                            placeholder="e.g. East Austin, TX"
                            maxLength={255}
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                        Bio
                    </label>
                    <textarea
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        rows={4}
                        maxLength={160}
                        className="w-full resize-none rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                        placeholder="What civic work do you do?"
                    />
                    <p className="text-[10px] font-mono text-text-secondary/70 text-right">{bio.length}/160</p>
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={isSaving || updateUser.isPending}
                        className="inline-flex items-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                        {isSaving || updateUser.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save identity
                    </button>
                </div>
            </form>
        </div>
    );
}
