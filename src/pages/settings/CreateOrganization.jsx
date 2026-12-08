// src/pages/settings/CreateOrganization.jsx
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useSwitchAccount } from '../../store/auth/useSwitchAccount';
import { apiFetch } from '../../api/apiClient';
import {
    ArrowLeft,
    Building2,
    CheckCircle2,
    Loader2,
    MapPin,
    Newspaper,
    GraduationCap,
    Megaphone,
    Handshake,
    Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ORG_TYPES = [
    {
        id: 'news_organization',
        label: 'News Organization',
        description: 'Newsroom, publication, or community media outlet.',
        Icon: Newspaper,
    },
    {
        id: 'scholarly_institute',
        label: 'Scholarly Institute',
        description: 'Research group, university lab, or policy institute.',
        Icon: GraduationCap,
    },
    {
        id: 'civic_activist_group',
        label: 'Civic / Activist Group',
        description: 'Campaign, union, mutual-aid network, or advocacy group.',
        Icon: Megaphone,
    },
    {
        id: 'community_coop',
        label: 'Community Co-Op',
        description: 'Member-owned co-operative or neighborhood enterprise.',
        Icon: Handshake,
    },
];

const EDITORIAL_ROLES = [
    { id: 'editor', label: 'Editor', description: 'Review and publish team drafts' },
    { id: 'journalist', label: 'Journalist', description: 'Report and publish under the banner' },
    { id: 'scholar', label: 'Scholar / Researcher', description: 'Publish research and analysis' },
    { id: 'contributor', label: 'Contributor', description: 'Write with editor review' },
];

export function CreateOrganization() {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const token = useAuthStore((state) => state.token);
    const setSession = useAuthStore((state) => state.setSession);
    const switchAccount = useSwitchAccount();

    const [orgType, setOrgType] = useState('civic_activist_group');
    const [displayName, setDisplayName] = useState('');
    const [username, setUsername] = useState('');
    const [mission, setMission] = useState('');
    const [city, setCity] = useState(user?.city_name || '');
    const [state, setState] = useState(user?.state || '');
    const [website, setWebsite] = useState('');
    const [roles, setRoles] = useState(['editor', 'journalist']);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const suggestedHandle = useMemo(
        () =>
            displayName
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9_]+/g, '_')
                .replace(/^_+|_+$/g, '')
                .slice(0, 20),
        [displayName]
    );

    const toggleRole = (roleId) => {
        setRoles((prev) =>
            prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
        );
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError(null);
        setIsSubmitting(true);

        try {
            const res = await apiFetch('/organizations', {
                method: 'POST',
                body: JSON.stringify({
                    organization: {
                        display_name: displayName.trim(),
                        username: (username || suggestedHandle).trim(),
                        org_type: orgType,
                        mission: mission.trim(),
                        city_name: city.trim(),
                        state: state.trim(),
                        website: website.trim(),
                        editorial_roles: roles,
                    },
                }),
            });

            const organization = res?.data?.organization || res?.organization;
            if (!organization?.id) {
                throw new Error('Organization was created, but the response was incomplete.');
            }

            const updatedUser = {
                ...user,
                memberships: [
                    ...(user?.memberships || []),
                    {
                        organization,
                        role: 'owner',
                        status: 'active',
                    },
                ],
            };

            if (setSession && token) setSession(token, updatedUser);

            switchAccount.mutate(organization.id, {
                onSettled: () => navigate('/settings?tab=org_workspace'),
            });
        } catch (err) {
            setError(err?.data?.message || err?.message || 'Could not create organization.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto px-4 md:px-0 py-6 text-left animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-border pb-4">
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[10px] font-black uppercase tracking-widest text-text-secondary">
                    <Building2 className="w-3.5 h-3.5 text-primary-container" />
                    Organization onboarding
                </span>
            </div>

            <div className="mt-6 space-y-2">
                <h1 className="text-3xl font-black text-text-primary tracking-tight">
                    Create your organization
                </h1>
                <p className="text-sm text-text-secondary max-w-2xl">
                    Set up a newsroom, scholarly institute, civic group, or community co-op. You become the owner and can invite editors, journalists, scholars, and contributors.
                </p>
            </div>

            {error && (
                <div className="mt-5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-500">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
                {/* Organization type */}
                <section className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
                    <div>
                        <h2 className="text-sm font-black uppercase tracking-widest text-text-secondary">
                            1. Organization type
                        </h2>
                        <p className="text-xs text-text-secondary/80 mt-1">
                            This influences the role badge shown next to your organization’s posts.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {ORG_TYPES.map(({ id, label, description, Icon }) => (
                            <button
                                key={id}
                                type="button"
                                onClick={() => setOrgType(id)}
                                className={cn(
                                    'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                                    orgType === id
                                        ? 'border-primary-container bg-primary-container/10 shadow-sm'
                                        : 'border-border bg-surface-container-low hover:border-primary-container/40'
                                )}
                            >
                                <span className={cn(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                                    orgType === id
                                        ? 'border-primary-container/30 bg-primary-container/15 text-primary-container'
                                        : 'border-border bg-card text-text-secondary'
                                )}>
                                    <Icon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-sm font-black text-text-primary">{label}</span>
                                    <span className="block text-[11px] text-text-secondary leading-relaxed mt-0.5">{description}</span>
                                </span>
                                {orgType === id && <CheckCircle2 className="w-4 h-4 text-primary-container shrink-0 ml-auto" />}
                            </button>
                        ))}
                    </div>
                </section>

                {/* Identity + mission */}
                <section className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
                    <h2 className="text-sm font-black uppercase tracking-widest text-text-secondary">
                        2. Identity &amp; mission
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                                Organization name *
                            </label>
                            <input
                                required
                                value={displayName}
                                onChange={(event) => setDisplayName(event.target.value)}
                                className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm font-semibold text-text-primary outline-none focus:border-primary-container"
                                placeholder="e.g. Metro Tenant Union"
                                maxLength={100}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                                Handle *
                            </label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-text-secondary">@</span>
                                <input
                                    value={username}
                                    onChange={(event) => setUsername(event.target.value)}
                                    className="w-full rounded-xl border border-border bg-surface-container-low pl-8 pr-3.5 py-2.5 text-sm font-mono text-text-primary outline-none focus:border-primary-container"
                                    placeholder={suggestedHandle || 'metro_tenants'}
                                    maxLength={20}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                            Mission statement
                        </label>
                        <textarea
                            rows={4}
                            value={mission}
                            onChange={(event) => setMission(event.target.value)}
                            className="w-full resize-none rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                            placeholder="What public service does this organization perform? Who does it serve?"
                            maxLength={1000}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                                City &amp; local constituencies
                            </label>
                            <input
                                value={city}
                                onChange={(event) => setCity(event.target.value)}
                                className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                                placeholder="Austin"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                                State / region
                            </label>
                            <input
                                value={state}
                                onChange={(event) => setState(event.target.value)}
                                className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                                placeholder="TX"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black uppercase tracking-widest text-text-secondary">
                                Website
                            </label>
                            <input
                                value={website}
                                onChange={(event) => setWebsite(event.target.value)}
                                className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm font-mono text-text-primary outline-none focus:border-primary-container"
                                placeholder="https://example.org"
                            />
                        </div>
                    </div>
                </section>

                {/* Editorial roles */}
                <section className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-black uppercase tracking-widest text-text-secondary">
                                3. Editorial roles
                            </h2>
                            <p className="text-xs text-text-secondary/80 mt-1">
                                Choose the roles you want to invite. You can change these later in Team &amp; Invitations.
                            </p>
                        </div>
                        <Users className="w-5 h-5 text-primary-container shrink-0" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {EDITORIAL_ROLES.map((role) => {
                            const selected = roles.includes(role.id);
                            return (
                                <button
                                    key={role.id}
                                    type="button"
                                    onClick={() => toggleRole(role.id)}
                                    className={cn(
                                        'flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer',
                                        selected
                                            ? 'border-amber-500/40 bg-amber-500/10'
                                            : 'border-border bg-surface-container-low hover:border-amber-500/30'
                                    )}
                                >
                                    <span className={cn(
                                        'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                                        selected ? 'border-amber-500 bg-amber-500 text-white' : 'border-border bg-card'
                                    )}>
                                        {selected && <CheckCircle2 className="h-3 w-3" />}
                                    </span>
                                    <span>
                                        <span className="block text-xs font-black text-text-primary">{role.label}</span>
                                        <span className="block text-[10px] text-text-secondary">{role.description}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
                    <p className="text-xs text-text-secondary flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-primary-container shrink-0" />
                        You will publish as the organization until you switch back to your personal identity.
                    </p>
                    <button
                        type="submit"
                        disabled={isSubmitting || !displayName.trim()}
                        className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-primary-container px-6 py-3 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Building2 className="w-4 h-4" />}
                        Create organization
                    </button>
                </div>
            </form>
        </div>
    );
}
