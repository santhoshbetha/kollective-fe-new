// src/features/settings/NotificationPrivacySettingsForm.jsx
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { apiFetch } from '../../api/apiClient';
import { Bell, Eye, Loader2, Lock, Mail, MapPin, MessageSquare, Save, ShieldCheck, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';

const DM_PRIVACY_OPTIONS = [
    {
        value: 'everyone',
        title: 'Everyone (Recommended)',
        description:
            "Anyone can message you. Messages from people you don't follow arrive in your Requests tab first.",
    },
    {
        value: 'local_and_state',
        title: 'My State & Local Jurisdictions Only',
        description:
            'Only people in your state, city, or local constituencies (and people you follow) can message you.',
    },
    {
        value: 'following_only',
        title: 'People I Follow Only',
        description: 'Only accounts you follow can send you direct messages.',
    },
    {
        value: 'off',
        title: 'Off',
        description:
            'Disable incoming direct messages completely. The Message button will be hidden on your profile.',
    },
];

const Toggle = ({ checked, onChange, label }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 outline-none',
            checked ? 'bg-primary-container border-primary-container' : 'bg-surface-container-high border-border'
        )}
    >
        <span
            className={cn(
                'pointer-events-none inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition duration-200 mt-[2px] ml-[2px]',
                checked ? 'translate-x-[20px]' : 'translate-x-0'
            )}
        />
    </button>
);

function SettingRow({ icon: Icon, title, description, checked, onChange, children }) {
    return (
        <div className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
            <div className="flex items-start gap-3 min-w-0">
                {Icon && (
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-container-low text-primary-container">
                        <Icon className="h-4 w-4" />
                    </span>
                )}
                <div className="min-w-0">
                    <p className="text-sm sm:text-base font-semibold text-foreground">{title}</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
                </div>
            </div>
            {children || (onChange && <Toggle checked={checked} onChange={onChange} label={title} />)}
        </div>
    );
}

export function NotificationPrivacySettingsForm() {
    const user = useAuthStore((state) => state.user);
    const queryClient = useQueryClient();
    const stored = user?.settings || {};
    const storedNotifications = stored.notifications || {};
    const storedPrivacy = stored.privacy || {};

    const [notifications, setNotifications] = useState({
        emailDigest: storedNotifications.email_digest ?? storedNotifications.emailDigest ?? true,
        mentionsReplies: storedNotifications.mentions_replies ?? storedNotifications.mentionsReplies ?? true,
        eventReminders: storedNotifications.event_reminders ?? storedNotifications.eventReminders ?? true,
        organizationUpdates:
            storedNotifications.organization_updates ?? storedNotifications.organizationUpdates ?? true,
    });

    const [privacy, setPrivacy] = useState({
        constituencyVisibility:
            storedPrivacy.constituency_visibility || storedPrivacy.constituencyVisibility || 'constituency',
        showInLocalDirectory:
            storedPrivacy.show_in_local_directory ?? storedPrivacy.showInLocalDirectory ?? true,
        allowEventInvites: storedPrivacy.allow_event_invites ?? storedPrivacy.allowEventInvites ?? true,
        discoverable: storedPrivacy.discoverable ?? true,
    });

    const [isSaving, setIsSaving] = useState(false);
    const [status, setStatus] = useState(null);
    const [dmPrivacy, setDmPrivacy] = useState(
        user?.dm_privacy || storedPrivacy.dm_privacy || 'everyone'
    );

    const setNotification = (key) => (value) =>
        setNotifications((prev) => ({ ...prev, [key]: value }));

    const setPrivacyValue = (key) => (value) => setPrivacy((prev) => ({ ...prev, [key]: value }));

    const handleSave = async () => {
        setIsSaving(true);
        setStatus(null);

        try {
            await apiFetch('/api/v1/settings/preferences', {
                method: 'POST',
                body: JSON.stringify({
                    dm_privacy: dmPrivacy,
                    notifications: {
                        email_digest: notifications.emailDigest,
                        mentions_replies: notifications.mentionsReplies,
                        event_reminders: notifications.eventReminders,
                        organization_updates: notifications.organizationUpdates,
                    },
                    privacy: {
                        constituency_visibility: privacy.constituencyVisibility,
                        show_in_local_directory: privacy.showInLocalDirectory,
                        allow_event_invites: privacy.allowEventInvites,
                        discoverable: privacy.discoverable,
                    },
                }),
            });
            useAuthStore.getState().updateActiveProfile({ dm_privacy: dmPrivacy });
            queryClient.invalidateQueries({ queryKey: ['profile'] });
            setStatus({ type: 'success', text: 'Notification, direct messaging, and privacy preferences saved.' });
        } catch (error) {
            setStatus({ type: 'error', text: error?.message || 'Could not save preferences.' });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-7 text-left animate-in fade-in duration-200">
            <div className="border-b border-border pb-4">
                <h2 className="text-2xl font-black text-text-primary tracking-tight">Notifications &amp; Privacy</h2>
                <p className="text-sm text-text-secondary mt-1">
                    Control how your local jurisdictions see you and which civic signals reach your inbox.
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

            <section className="rounded-2xl border border-border bg-card p-5 shadow-none dark:shadow-sm divide-y divide-border">
                <div className="mb-1 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-text-secondary">
                    <Bell className="h-4 w-4 text-primary-container" />
                    Civic activity alerts
                </div>

                <SettingRow
                    icon={Mail}
                    title="Email digest"
                    description="A periodic summary of mentions, events, and org updates."
                    checked={notifications.emailDigest}
                    onChange={setNotification('emailDigest')}
                />
                <SettingRow
                    icon={Smartphone}
                    title="Mentions & replies"
                    description="In-app alerts when neighbors reply to or mention you."
                    checked={notifications.mentionsReplies}
                    onChange={setNotification('mentionsReplies')}
                />
                <SettingRow
                    icon={MapPin}
                    title="Event reminders"
                    description="RSVP reminders for events in your local jurisdictions."
                    checked={notifications.eventReminders}
                    onChange={setNotification('eventReminders')}
                />
                <SettingRow
                    icon={ShieldCheck}
                    title="Organizations & co-ops"
                    description="Invitations, endorsement progress, and assembly notices."
                    checked={notifications.organizationUpdates}
                    onChange={setNotification('organizationUpdates')}
                />
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 shadow-none dark:shadow-sm space-y-3">
                <div className="mb-1 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-text-secondary">
                    <MessageSquare className="h-4 w-4 text-primary-container" />
                    Direct Messaging Privacy
                </div>

                <div className="grid gap-3">
                    {DM_PRIVACY_OPTIONS.map((option) => {
                        const active = dmPrivacy === option.value;
                        return (
                            <label
                                key={option.value}
                                className={cn(
                                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
                                    active
                                        ? 'border-primary-container/40 bg-primary-container/10'
                                        : 'border-border bg-surface-container-low/40 hover:border-primary-container/30'
                                )}
                            >
                                <input
                                    type="radio"
                                    name="dm_privacy"
                                    value={option.value}
                                    checked={active}
                                    onChange={() => setDmPrivacy(option.value)}
                                    className="mt-1 h-4 w-4 shrink-0 accent-primary-container cursor-pointer"
                                />
                                <span className="min-w-0">
                                    <span className="block text-sm font-bold text-foreground">
                                        {option.title}
                                    </span>
                                    <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">
                                        {option.description}
                                    </span>
                                </span>
                            </label>
                        );
                    })}
                </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 shadow-none dark:shadow-sm divide-y divide-border">
                <div className="mb-1 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-text-secondary">
                    <Eye className="h-4 w-4 text-primary-container" />
                    Local jurisdiction visibility
                </div>

                <SettingRow
                    icon={MapPin}
                    title="Who can see your local jurisdictions"
                    description="Controls the location labels and district codes shown on your profile and activity."
                >
                    <select
                        value={privacy.constituencyVisibility}
                        onChange={(e) => setPrivacyValue('constituencyVisibility')(e.target.value)}
                        className="rounded-xl border border-border bg-surface-container-low px-3 py-2 text-sm font-semibold text-text-primary outline-none focus:border-primary-container cursor-pointer"
                    >
                        <option value="constituency">Local constituents</option>
                        <option value="state">Anyone in my state</option>
                        <option value="public">Everyone</option>
                        <option value="private">Only me</option>
                    </select>
                </SettingRow>

                <SettingRow
                    icon={MapPin}
                    title="Appear in local directories"
                    description="Let neighbors discover you in local business and organizer indexes."
                    checked={privacy.showInLocalDirectory}
                    onChange={setPrivacyValue('showInLocalDirectory')}
                />
                <SettingRow
                    icon={Bell}
                    title="Allow event invitations"
                    description="Organizers in your local jurisdictions can invite you to events."
                    checked={privacy.allowEventInvites}
                    onChange={setPrivacyValue('allowEventInvites')}
                />
                <SettingRow
                    icon={Lock}
                    title="Discoverable profile"
                    description="Allow your profile to appear in search and suggestions."
                    checked={privacy.discoverable}
                    onChange={setPrivacyValue('discoverable')}
                />
            </section>

            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save preferences
                </button>
            </div>
        </div>
    );
}
