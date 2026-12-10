// src/pages/ProfilePage.jsx
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProfileQuery, useToggleFollowMutation } from '../../features/profile/useProfileFeature';
import { ProfileFeed } from '../../features/profile/ProfileFeed';
import { PinnedPostsSection } from '../../features/profile/PinnedPostsSection';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useDirectMessageStore } from '../../store/useDirectMessageStore';
import { UserAvatar } from '../../components/accounts/UserAvatar';
import { ProfileCoverBanner } from '../../components/profile/ProfileCoverBanner';
import { FollowedTagsList } from '../../components/posts/FollowedTagsList';

export const ProfilePage = () => {
    const { username } = useParams();
    const navigate = useNavigate();
    const openDM = useDirectMessageStore((state) => state.openDM);
    const [activeProfileTab, setActiveProfileTab] = useState('posts');

    const profileTabs = [
        { id: 'posts', label: 'Posts', icon: 'article' },
        { id: 'replies', label: 'Replies', icon: 'forum' },
        { id: 'media', label: 'Media', icon: 'perm_media' },
        { id: 'tags', label: 'Followed Tags', icon: 'hash_badge' }
    ];

    // Connect session stores to toggle administrative edit credentials hooks inline
    const currentUser = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const isOrgNonAdmin = activeAccount?.type === 'organization' && !['admin', 'owner'].includes(activeAccount?.role?.toLowerCase());
    const orgNonAdminTooltip = "Only administrators can perform social actions on behalf of this organization";
    const targetUsername = username || currentUser?.username || activeAccount?.username;
    const isOwnProfile = !username ||
        (currentUser?.handle && currentUser.handle.toLowerCase().replace('@', '') === targetUsername?.toLowerCase()) ||
        (currentUser?.username && currentUser.username.toLowerCase() === targetUsername?.toLowerCase());

    const { data: remoteProfile, isPending, isError, error } = useProfileQuery(targetUsername);
    const toggleFollow = useToggleFollowMutation(targetUsername);
    const profile = remoteProfile || (isOwnProfile ? (currentUser || activeAccount) : null);

    const isBlockedProfile = Boolean(
        (isError && (
            error?.status === 403 ||
            error?.data?.error === 'blocked' ||
            /blocked/i.test(error?.message || '')
        )) ||
        profile?.error === 'blocked' ||
        profile?.blocked_by === true ||
        profile?.relationship?.blocked_by === true
    );

    if (isPending && !profile) {
        return (
            <div className="pt-32 text-center flex flex-col items-center justify-center gap-4 w-full">
                <div className="w-8 h-8 rounded-full border-2 border-t-primary-container border-white/10 animate-spin" />
                <p className="text-text-secondary text-xs font-mono font-bold uppercase tracking-widest animate-pulse">Resolving citizen credentials...</p>
            </div>
        );
    }

    if (isBlockedProfile) {
        return (
            <div className="max-w-3xl mx-auto py-24 px-6 flex flex-col items-center justify-center text-center">
                <div
                    data-testid="blocked-profile-banner"
                    className="blocked-profile-banner glass-panel rounded-2xl border border-rose-500/30 bg-[#141414] p-10 max-w-lg w-full flex flex-col items-center gap-4 shadow-2xl"
                >
                    <span className="material-symbols-outlined text-4xl text-rose-500">block</span>
                    <h1 className="text-2xl font-extrabold text-text-primary tracking-tight">
                        You are blocked
                    </h1>
                    <p className="text-sm text-text-secondary leading-relaxed">
                        You are blocked. You are blocked from following or viewing this account&apos;s posts.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate('/home')}
                        className="mt-2 px-6 py-2.5 rounded-xl bg-surface-container-high border border-white/10 text-text-primary text-xs font-bold uppercase tracking-wider hover:bg-white/10 transition-all cursor-pointer"
                    >
                        Return to Feed
                    </button>
                </div>
            </div>
        );
    }

    if ((isError && !profile) || !profile) {
        return (
            <div className="pt-32 text-center max-w-md mx-auto flex flex-col items-center gap-4">
                <span className="material-symbols-outlined text-4xl text-rose-500">no_accounts</span>
                <h2 className="text-xl font-black text-white tracking-tight">Node Address Unresolved</h2>
                <p className="text-sm text-text-secondary">The requested identity profile parameters do not exist across this localized network grid topology configuration.</p>
                <button type="button" onClick={() => navigate('/home')} className="mt-2 px-5 py-2.5 bg-surface-container border border-white/10 rounded-xl text-xs font-bold text-white hover:bg-surface-container-high transition-colors cursor-pointer">Return to Grid</button>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto flex flex-col gap-6 pb-20 w-full relative animate-in fade-in duration-300">

            {/* 🏙️ PANORAMIC HEADER BANNER FRAME MATRIX */}
            <div className="w-full rounded-2xl border border-white/5 overflow-hidden relative shadow-md select-none">
                <ProfileCoverBanner
                    bannerUrl={profile.cover_image_url || profile.banner || profile.headerImage}
                    isOwnProfile={isOwnProfile}
                    onEditCover={() => navigate('/settings/profile')}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
            </div>

            {/* 👤 AVATAR & IDENTITY DISPATCH TOOLBAR LAYER */}
            <div className="flex justify-between items-end px-4 -mt-16 relative z-10 select-none">
                {/* Profile Large Avatar Cap */}
                <UserAvatar user={profile} className="w-24 h-24 border-4 border-[#141414] shadow-xl shrink-0 text-3xl font-bold" roundedClassName="rounded-2xl" />

                {/* Action button toggles based on relational session authentication mapping */}
                <div className="flex items-center gap-2">
                    {!isOwnProfile && profile?.can_message === true && String(profile?.id) !== String(currentUser?.id) && (
                        <button
                            type="button"
                            onClick={() => openDM(profile)}
                            className="px-4 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer bg-surface-container border border-white/10 text-text-primary hover:bg-surface-container-high hover:border-white/20 shadow-md flex items-center gap-1.5"
                        >
                            <span className="material-symbols-outlined text-sm text-primary-container">chat</span>
                            <span>Message</span>
                        </button>
                    )}
                    {isOwnProfile ? (
                        <button
                            type="button"
                            onClick={() => navigate(`/profile/edit`)}
                            className="px-5 py-2 bg-surface-container border border-white/10 rounded-xl text-xs font-bold text-text-primary hover:bg-surface-container-high hover:border-white/20 transition-all active:scale-95 cursor-pointer shadow-md"
                        >
                            Edit Credentials
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => !isOrgNonAdmin && toggleFollow.mutate({ targetId: profile.id || username })}
                            disabled={toggleFollow.isPending || isOrgNonAdmin}
                            title={isOrgNonAdmin ? orgNonAdminTooltip : undefined}
                            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 border ${
                                isOrgNonAdmin
                                    ? 'bg-surface-container-high border-white/5 text-text-secondary/40 opacity-40 cursor-not-allowed'
                                    : profile.following
                                    ? 'bg-surface-container-high border-white/5 text-text-secondary cursor-pointer'
                                    : 'bg-primary-container text-white border-primary-container crimson-glow font-black cursor-pointer'
                            }`}
                        >
                            {toggleFollow.isPending ? 'Processing...' : profile.following ? 'Following ✓' : 'Follow'}
                        </button>
                    )}
                </div>
            </div>

            {/* 📝 METADATA BLOCK PROFILE FIELDS INFORMATION CARD */}
            <div className="px-4 space-y-3 mt-2 flex flex-col">
                <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary tracking-tight">{profile.name}</h1>
                        {profile.verified && <span className="material-symbols-outlined text-[18px] text-primary-container shadow-sm" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>}
                        {profile.role && <span className="text-[10px] font-mono font-black uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded border border-white/10 text-text-secondary">{profile.role}</span>}
                    </div>
                    <p className="text-xs font-mono font-bold text-primary-container mt-0.5">@{profile.username}@kollective.social</p>
                </div>

                {/* Profile Bio plain string descriptions block */}
                {profile.bio && (
                    <p className="text-[15px] font-serif text-text-secondary leading-relaxed max-w-xl whitespace-pre-wrap">
                        {profile.bio}
                    </p>
                )}

                {/* 📊 NUMERICAL ACCOUNT RELATIONSHIP SCALING TRACKERS */}
                <div className="flex items-center gap-5 pt-2 text-sm select-none border-t border-white/5 mt-1">
                    <div className="flex items-center gap-1 font-mono text-xs">
                        <span className="font-black text-text-primary">{(profile.followingCount || 0).toLocaleString()}</span>
                        <span className="text-text-secondary/50 uppercase tracking-wider text-[11px] font-bold">Following</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-xs">
                        <span className="font-black text-text-primary">{(profile.followersCount || 0).toLocaleString()}</span>
                        <span className="text-text-secondary/50 uppercase tracking-wider text-[11px] font-bold">Followers</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-xs ml-auto text-text-secondary/40 font-bold uppercase tracking-widest text-[10px]">
                        <span className="material-symbols-outlined text-sm">lan</span>
                        <span>Node ID: {profile.id || 'unindexed'}</span>
                    </div>
                </div>
            </div>

            {/* 🧭 Horizontal Dashboard Navigation Tab Bar */}
            <div className="flex border-b border-white/5 bg-surface-container-lowest/30 p-1 rounded-xl select-none" role="tablist">
                {profileTabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeProfileTab === tab.id}
                        onClick={() => setActiveProfileTab(tab.id)}
                        className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all border border-transparent cursor-pointer flex items-center justify-center gap-1.5 ${
                            activeProfileTab === tab.id
                                ? 'bg-surface-container-high text-text-primary border-white/5 font-black shadow-sm'
                                : 'text-text-secondary hover:text-text-primary bg-transparent'
                        }`}
                    >
                        {tab.icon && tab.icon !== 'hash_badge' && (
                            <span className="material-symbols-outlined text-sm">{tab.icon}</span>
                        )}
                        {tab.icon === 'hash_badge' && (
                            <span className="font-mono text-sm font-black text-primary-container">#</span>
                        )}
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            <div className="profile-content w-full">
                {activeProfileTab === 'tags' ? (
                    <div className="animate-in fade-in duration-200">
                        <FollowedTagsList />
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        <PinnedPostsSection
                            accountId={profile.id}
                            isOwnProfile={isOwnProfile}
                        />
                        <ProfileFeed username={targetUsername || profile?.id || 'me'} />
                    </div>
                )}
            </div>

        </div>
    );
};
