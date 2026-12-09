import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useUpdateUser, useProfileMediaUpload, useProfileQuery } from '../../features/profile/useProfileFeature';
import { apiFetch } from '../../api/apiClient';
import { ImageUploader } from '../../components/ImageUploader';
import { MapPin, Globe, Loader2, Save } from 'lucide-react';
import { cleanProfileText } from '../../utils/profileTextUtils';

export const EditProfilePage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const isOrg = activeAccount?.type === 'organization';
    const profileEntity = isOrg ? activeAccount : user;
    const profileInitial =
        (profileEntity?.display_name || profileEntity?.name || profileEntity?.username || 'A')
            .trim()
            .charAt(0)
            .toUpperCase() || 'A';

    const updateUserMutation = useUpdateUser();
    const uploadProfileMedia = useProfileMediaUpload();
    const profileUsername =
        profileEntity?.username ||
        (profileEntity?.handle ? profileEntity.handle.replace('@', '') : '');
    const { data: queriedProfile } = useProfileQuery(profileUsername);

    // Form states prefilled with unified fallback user or organization context details
    const [name, setName] = useState(profileEntity?.name || profileEntity?.display_name || '');
    const [handle, setHandle] = useState(profileEntity?.username || (profileEntity?.handle ? profileEntity.handle.replace('@', '') : ''));
    const [email, setEmail] = useState(user?.email || '');
    const [bio, setBio] = useState(profileEntity?.bio || '');
    const [location, setLocation] = useState(
        () => cleanProfileText(profileEntity?.location) || cleanProfileText(profileEntity?.city_name) || ''
    );
    const [website, setWebsite] = useState(profileEntity?.website || profileEntity?.official_website || '');
    const [avatar, setAvatar] = useState(profileEntity?.avatar_url || profileEntity?.avatar || '');
    const [banner, setBanner] = useState(
        profileEntity?.cover_image_url ||
        profileEntity?.header_url ||
        profileEntity?.banner ||
        profileEntity?.header ||
        profileEntity?.cover_image ||
        ''
    );
    const [isSavingLocal, setIsSavingLocal] = useState(false);
    const [isAvatarUploading, setIsAvatarUploading] = useState(false);
    const [isBannerUploading, setIsBannerUploading] = useState(false);

    // Re-sync from the freshest profile query so an existing banner/avatar is
    // visible even if the auth-store snapshot predates the upload.
    useEffect(() => {
        const source = queriedProfile?.data || queriedProfile?.user || queriedProfile;
        if (!source) return;

        const nextBanner =
            source.cover_image_url ||
            source.header_url ||
            source.banner ||
            source.header ||
            source.cover_image ||
            '';
        const nextAvatar = source.avatar_url || source.avatar || '';

        if (nextBanner) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setBanner(nextBanner);
        }
        if (nextAvatar) {
            setAvatar(nextAvatar);
        }
    }, [queriedProfile]);

    const persistMedia = async (assetType, finalUrl) => {
        if (isOrg) {
            const payload = assetType === 'avatar'
                ? { avatar_url: finalUrl, avatar: finalUrl }
                : { cover_image_url: finalUrl, banner: finalUrl };
            await apiFetch('/org-settings/profile', {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            useAuthStore.getState().updateActiveProfile(payload);
            queryClient.invalidateQueries({ queryKey: ['profile', profileUsername] });
            queryClient.invalidateQueries({ queryKey: ['profile'] });
        } else {
            const payload = assetType === 'avatar'
                ? { avatar_url: finalUrl }
                : { cover_image_url: finalUrl };
            await updateUserMutation.mutateAsync(payload);
        }
    };

    const handleAvatarSelected = async (dataUrl) => {
        if (!dataUrl) return;
        const previous = avatar;
        setAvatar(dataUrl);
        setIsAvatarUploading(true);
        try {
            const { finalUrl } = await uploadProfileMedia.mutateAsync({ dataUrl, type: 'avatar' });
            setAvatar(finalUrl);
            await persistMedia('avatar', finalUrl);
            toast.success('Profile picture updated');
        } catch (err) {
            setAvatar(previous);
            toast.error(err?.message || 'Unable to update your profile picture.');
        } finally {
            setIsAvatarUploading(false);
        }
    };

    const handleBannerSelected = async (dataUrl) => {
        if (!dataUrl) return;
        const previous = banner;
        setBanner(dataUrl);
        setIsBannerUploading(true);
        try {
            const { finalUrl } = await uploadProfileMedia.mutateAsync({ dataUrl, type: 'banner' });
            setBanner(finalUrl);
            await persistMedia('banner', finalUrl);
            toast.success('Profile banner updated');
        } catch (err) {
            setBanner(previous);
            toast.error(err?.message || 'Unable to update the profile banner.');
        } finally {
            setIsBannerUploading(false);
        }
    };

    const handleAvatarRemove = async () => {
        const previous = avatar;
        setAvatar('');
        setIsAvatarUploading(true);
        try {
            if (isOrg) {
                const payload = { avatar_url: null, avatar: null };
                await apiFetch('/org-settings/profile', {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                useAuthStore.getState().updateActiveProfile({ avatar_url: '', avatar: '' });
            } else {
                await updateUserMutation.mutateAsync({ avatar_url: null });
                useAuthStore.getState().updateActiveProfile({ avatar_url: '', avatar: '' });
            }
            toast.success('Profile picture removed');
        } catch (err) {
            setAvatar(previous);
            toast.error(err?.message || 'Unable to remove your profile picture.');
        } finally {
            setIsAvatarUploading(false);
        }
    };

    const handleBannerRemove = async () => {
        const previous = banner;
        setBanner('');
        setIsBannerUploading(true);
        try {
            if (isOrg) {
                const payload = { cover_image_url: null, banner: null };
                await apiFetch('/org-settings/profile', {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
            } else {
                await updateUserMutation.mutateAsync({ cover_image_url: null });
            }
            useAuthStore.getState().updateActiveProfile({
                cover_image_url: '',
                banner: '',
                header: '',
                header_url: '',
                header_image: ''
            });
            toast.success('Profile banner removed');
        } catch (err) {
            setBanner(previous);
            toast.error(err?.message || 'Unable to remove the profile banner.');
        } finally {
            setIsBannerUploading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSavingLocal(true);

        const textPayload = {
            display_name: cleanProfileText(name),
            bio: cleanProfileText(bio),
            official_website: cleanProfileText(website),
            location: cleanProfileText(location)
        };

        try {
            if (isOrg) {
                const payload = {
                    ...textPayload,
                    name: textPayload.display_name,
                    website: textPayload.official_website
                };
                await apiFetch('/org-settings/profile', {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                useAuthStore.getState().updateActiveProfile(payload);
                queryClient.invalidateQueries({ queryKey: ['profile', profileUsername] });
                queryClient.invalidateQueries({ queryKey: ['profile'] });
            } else {
                await updateUserMutation.mutateAsync(textPayload);
            }

            navigate('/settings');
        } catch (err) {
            console.error('Error updating profile context parameters:', err);
            toast.error(err?.message || 'Unable to save profile changes. Please try again.');
        } finally {
            setIsSavingLocal(false);
        }
    };

    const handleCancel = () => {
        navigate('/settings');
    };

    const isPendingTx = isSavingLocal || updateUserMutation.isPending;

    return (
        <div className="space-y-6 font-sans text-left animate-in fade-in duration-200">

            {/* Header Block Section */}
            <div className="border-b border-white/5 pb-4 select-none">
                <h2 className="text-2xl font-black text-text-primary dark:text-white tracking-tight">
                    {isOrg ? 'Edit Organization Profile' : 'Edit Profile'}
                </h2>
                <p className="text-sm text-text-secondary mt-0.5 font-medium">
                    {isOrg
                        ? 'Update organization profile information and appearance parameters'
                        : 'Update your profile information and appearance parameters'}
                </p>
            </div>

            {/* Profile Graphics Canvas Settings Card Layout */}
            <div className="bg-surface-container/40 border border-black/10 dark:border-white/10 rounded-2xl overflow-hidden shadow-xl transition-colors">

                {/* Banner Upload Matrix Box */}
                <div className="p-6 sm:p-8 pb-4">
                    <div className="mb-4 select-none">
                        <h3 className="text-xl font-black text-text-primary dark:text-white tracking-tight mb-1">Profile Banner</h3>
                        <p className="text-sm text-text-secondary font-medium">Recommended scale layout: 1200x400px. Drag &amp; drop or upload your header image canvas.</p>
                    </div>
                    <ImageUploader
                        mode="banner"
                        aspectRatio={3}
                        value={banner}
                        onChange={(newBanner) => { if (newBanner) handleBannerSelected(newBanner); }}
                        onImageRemove={handleBannerRemove}
                        isUploading={isBannerUploading}
                        label="Upload Header Image"
                    />
                </div>

                {/* Profile Picture Upload Matrix Box */}
                <div className="px-6 sm:px-8 py-6 border-t border-black/5 dark:border-white/5">
                    <ImageUploader
                        mode="avatar"
                        aspectRatio={1}
                        value={avatar}
                        onChange={(newAvatar) => { if (newAvatar) handleAvatarSelected(newAvatar); }}
                        onImageRemove={handleAvatarRemove}
                        isUploading={isAvatarUploading}
                        fallbackInitials={profileInitial}
                        label="Profile Picture"
                        description="Recommended resolution: 400x400px. Select, crop, and position your profile picture vector node."
                    />
                </div>
                {/* Form Fields Content Sheet */}
                <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6 border-t border-black/5 dark:border-white/5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Username Field */}
                        <div className="space-y-2">
                            <label className="text-xs font-black text-text-secondary uppercase tracking-widest select-none block ml-1">Username</label>
                            <input
                                value={handle}
                                onChange={(e) => setHandle(e.target.value)}
                                className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-base font-bold text-text-primary dark:text-white focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all focus:outline-none"
                                placeholder="@username"
                                type="text"
                                required
                            />
                        </div>
                        {/* Display Name Field */}
                        <div className="space-y-2">
                            <label className="text-xs font-black text-text-secondary uppercase tracking-widest select-none block ml-1">Display Name</label>
                            <input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-base font-bold text-text-primary dark:text-white focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all focus:outline-none"
                                placeholder="Enter display name"
                                type="text"
                                required
                            />
                        </div>
                    </div>

                    {/* Email Configuration Field (Personal user profiles only) */}
                    {!isOrg && (
                        <div className="space-y-2">
                            <label className="text-xs font-black text-text-secondary uppercase tracking-widest select-none block ml-1">
                                Email Coordinates
                            </label>
                            <input
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-base font-bold text-text-primary dark:text-white focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all focus:outline-none"
                                type="email"
                                placeholder="writer@domain.com"
                                required
                            />
                        </div>
                    )}

                    {/* Bio & Mission Statement Textarea */}
                    <div className="space-y-2">
                        <div className="flex justify-between select-none">
                            <label className="text-xs font-black text-text-secondary uppercase tracking-widest block ml-1">Profile Bio</label>
                            <span className="text-xs font-bold text-text-secondary/60">{bio.length}/160 characters</span>
                        </div>
                        <textarea
                            value={bio}
                            onChange={(e) => setBio(e.target.value.slice(0, 160))}
                            className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-base font-medium text-text-primary dark:text-white focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all focus:outline-none resize-none leading-relaxed"
                            placeholder="Tell us about yourself or your collective mission parameters..."
                            rows={4}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Geographic Proximity Location Field */}
                        <div className="space-y-2">
                            <label className="text-xs font-black text-text-secondary uppercase tracking-widest select-none block ml-1">Location</label>
                            <div className="relative">
                                <MapPin className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary/60" />
                                <input
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    className="w-full bg-surface-container-low border border-border rounded-xl pl-12 pr-4 py-3 text-base font-bold text-text-primary dark:text-white focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all focus:outline-none"
                                    placeholder="e.g. Austin, TX"
                                    type="text"
                                />
                            </div>
                        </div>
                        {/* Website External Domain Field */}
                        <div className="space-y-2">
                            <label className="text-xs font-black text-text-secondary uppercase tracking-widest select-none block ml-1">Official Website</label>
                            <div className="relative">
                                <Globe className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary/60" />
                                <input
                                    value={website}
                                    onChange={(e) => setWebsite(e.target.value)}
                                    className="w-full bg-surface-container-low border border-border rounded-xl pl-12 pr-4 py-3 text-base font-bold text-text-primary dark:text-white focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all focus:outline-none"
                                    placeholder="https://yourwebsite.com"
                                    type="url"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Master Form Control Actions Row */}
                    <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-black/5 dark:border-white/5 select-none text-xs uppercase font-bold tracking-wider">
                        <button
                            type="submit"
                            disabled={isPendingTx}
                            className="flex-1 sm:flex-none px-8 py-3.5 bg-primary-container text-white rounded-xl 
                            font-black hover:brightness-105 active:scale-95 transition-all shadow-md 
                            flex items-center justify-center gap-2 border-none cursor-pointer outline-none 
                            crimson-glow disabled:opacity-40"
                        >
                            {isPendingTx ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                    <span>Saving Profile...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="w-4 h-4 stroke-[2.5px]" />
                                    <span>Save Profile</span>
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={handleCancel}
                            className="flex-1 sm:flex-none px-8 py-3.5 bg-surface-container-low border border-border hover:bg-surface-container-high text-text-primary rounded-xl font-black active:scale-95 transition-all outline-none cursor-pointer text-xs font-bold"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
