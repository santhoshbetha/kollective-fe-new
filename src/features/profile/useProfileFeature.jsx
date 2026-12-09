// src/features/profile/useProfileFeature.js
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useAccountsStore } from '../../store/useAccountsStore';
import { usePostsStore } from '../../store/usePostsStore';

/**
 * 👤 Query: Fetches a single user profile record cleanly by their specific username handle
 */
export function useProfileQuery(username) {
    return useQuery({
        queryKey: ['profile', username],
        queryFn: async () => {
            const res = await apiFetch(`/api/v1/accounts/${username}`);
            // Unpack if the backend returns a wrapped data payload object
            return res?.data || res;
        },
        enabled: !!username,
        retry: (failureCount, error) => error?.status !== 403 && error?.status !== 404 && failureCount < 1,
        staleTime: 1000 * 60 * 5, // Profile metadata remains fresh for 5 minutes
    });
}

/**
 * 🚀 UNIFIED PAGINATION CURSOR EXTRACTOR
 * Safely parses layout variations to align with Elixir/Oban next_cursor conventions.
 */
const getNextCursor = (lastPage) => {
    if (!lastPage) return undefined;

    // 1. Check for dedicated next_cursor token returned from your Elixir queries
    if (lastPage.next_cursor) return lastPage.next_cursor;
    if (lastPage.nextPageId) return lastPage.nextPageId;

    // 2. Fallback to extracting the ID of the last item in the list array
    const posts = lastPage.posts || lastPage.data || (Array.isArray(lastPage) ? lastPage : []);
    if (posts.length > 0) {
        return posts[posts.length - 1]?.id;
    }

    return undefined;
};

/**
 * 🗳️ Upgraded Infinite Query: Handles both split-mode root tracking and complete reply streams.
 * Replaces both previous duplicate functions with a single, highly performant query pipeline.
 * 
 * @param {string} username - Target handle to load posts for
 * @param {string} currentMode - 'root_only' or 'with_replies'
 */
export function useProfileTimelineQuery(username, currentMode = 'with_replies', options = {}) {
    const { type = null, onlyMedia = false } = options;
    const typeParam = type ? `&type=${encodeURIComponent(type)}` : '';
    const mediaParam = onlyMedia ? '&only_media=true' : '';

    return useInfiniteQuery({
        queryKey: ['profile', username, 'timeline-stream', currentMode, type || 'all', Boolean(onlyMedia)],
        queryFn: async ({ pageParam = null }) => {
            const maxIdParam = pageParam ? `&max_id=${pageParam}` : '';
            // Enforce Fediverse parameters: root_only triggers the exclude_replies flag on Elixir
            const excludeRepliesFlag = currentMode === 'root_only' ? '&exclude_replies=true' : '';

            let res;
            try {
                res = await apiFetch(
                    `/api/v1/accounts/${username}/statuses?limit=20${excludeRepliesFlag}${typeParam}${mediaParam}${maxIdParam}`
                );
            } catch {
                res = await apiFetch(
                    `/api/v1/accounts/${username}/posts?limit=20${excludeRepliesFlag}${typeParam}${mediaParam}${maxIdParam}`
                );
            }
            return res?.data || res;
        },
        getNextPageParam: getNextCursor,
        initialPageParam: null,
        retry: (failureCount, error) => error?.status !== 403 && error?.status !== 404 && failureCount < 1,
        enabled: !!username,
    });
}

/**
 * 🎛️ Mutation: Dispatches persistent profile description modifications to your storage layer
 */
export function useUpdateProfileMutation(username) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (updatedFields) => {
            return apiFetch('/api/v1/profile', {
                method: 'PUT',
                body: JSON.stringify(updatedFields),
            });
        },
        onSuccess: (updatedData) => {
            const accountObj = updatedData?.data || updatedData;

            if (accountObj && accountObj.id) {
                // Sync Zustand normalization directory cache tables instantly
                useAccountsStore.getState().importFetchedAccounts([accountObj]);
            }

            // Invalidate and refresh query states concurrently across all active screen panels
            queryClient.invalidateQueries({ queryKey: ['profile', username] });
            queryClient.setQueryData(['profile', username], accountObj);
        },
    });
}

/**
 * ⚙️ Mutation: Syncs logged-in identity modifications with your secure authentication sessions
 */
export function useUpdateUser() {
    const queryClient = useQueryClient();
    const setSession = useAuthStore((state) => state.setSession);
    const token = useAuthStore((state) => state.token);
    const currentUser = useAuthStore((state) => state.user);

    return useMutation({
        mutationFn: async (updatedData) => {
            const res = await apiFetch('/api/v1/profile', {
                method: 'PUT',
                body: JSON.stringify(updatedData),
            });
            return res?.data || res?.user || res;
        },
        onSuccess: (updatedUser) => {
            // Flash absolute auth query identifiers cleanly
            queryClient.invalidateQueries({ queryKey: ['user', 'me'] });
            queryClient.invalidateQueries({ queryKey: ['user', 'profile'] });
            // Existing feed cards must repaint with the new avatar immediately.
            queryClient.invalidateQueries({ queryKey: ['posts'] });
            queryClient.invalidateQueries({ queryKey: ['feed'] });
            queryClient.invalidateQueries({ queryKey: ['timeline'] });
            queryClient.invalidateQueries({ queryKey: ['profile'] });

            if (updatedUser) {
                const userObj = updatedUser.data || updatedUser.user || updatedUser;

                const hasAvatar = 'avatar_url' in userObj || 'avatar' in userObj;
                const hasCover =
                    'cover_image_url' in userObj ||
                    'banner' in userObj ||
                    'header' in userObj ||
                    'header_url' in userObj;

                const nextAvatar = hasAvatar
                    ? (userObj.avatar_url ?? userObj.avatar ?? '')
                    : (currentUser?.avatar_url ?? currentUser?.avatar ?? '');
                const nextCover = hasCover
                    ? (userObj.cover_image_url ?? userObj.banner ?? userObj.header ?? userObj.header_url ?? '')
                    : (currentUser?.cover_image_url ?? currentUser?.banner ?? currentUser?.header ?? '');

                // 🚀 STRUCTURAL NORMALIZATION FIX: Standardize asset parameter names
                const mergedUser = {
                    ...currentUser,
                    ...userObj,
                    avatar: nextAvatar,
                    avatar_url: nextAvatar,
                    banner: nextCover,
                    cover_image_url: nextCover,
                };

                // Update authentication layer session keys
                setSession(token, mergedUser);

                // Repaint any already-rendered post cards/hover cards immediately.
                usePostsStore.getState().syncAuthorAvatar(mergedUser.id, nextAvatar);
                useAccountsStore.getState().importFetchedAccounts([mergedUser]);

                // Also update the global Accounts directory if the user has a profile row matching
                if (mergedUser.username) {
                    queryClient.invalidateQueries({ queryKey: ['profile', mergedUser.username] });
                    queryClient.setQueryData(['profile', mergedUser.username], mergedUser);
                }
            }
        },
    });
}

const dataUrlToBlob = (dataUrl) => {
    const [header, base64] = String(dataUrl || '').split(',');
    const mime = /data:([^;]+);base64/.exec(header || '')?.[1] || 'image/jpeg';
    const binary = typeof atob === 'function' ? atob(base64 || '') : '';
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }
    return new Blob([bytes], { type: mime });
};

/**
 * 📸 Uploads a cropped avatar/banner immediately through the profile presign
 * route and returns the final CDN URL. Callers persist it on the correct
 * profile context (personal user or active organization).
 */
export function useProfileMediaUpload() {
    return useMutation({
        mutationFn: async ({ dataUrl, type }) => {
            if (!dataUrl || !String(dataUrl).startsWith('data:')) {
                throw new Error('Please choose an image to upload.');
            }

            const assetType = type === 'avatar' ? 'avatar' : 'cover';
            const blob = dataUrlToBlob(dataUrl);
            const extension = blob.type.includes('png')
                ? 'png'
                : blob.type.includes('webp')
                    ? 'webp'
                    : 'jpg';
            const filename = `${assetType}-${Date.now()}.${extension}`;

            const presign = await apiFetch(
                `/profile/media/presign?filename=${encodeURIComponent(filename)}&type=${assetType}&content_type=${encodeURIComponent(blob.type)}`
            );
            const uploadUrl = presign?.upload_url || presign?.data?.upload_url;
            const finalUrl = presign?.final_asset_url || presign?.data?.final_asset_url;

            if (!uploadUrl || !finalUrl) {
                throw new Error('Unable to prepare the profile image upload.');
            }

            const uploadResponse = await fetch(uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': blob.type },
                body: blob,
            });

            if (!uploadResponse.ok) {
                let detail = 'Unable to upload the profile image.';

                try {
                    const payload = await uploadResponse.json();
                    if (payload?.message) detail = payload.message;
                    else if (payload?.error) detail = payload.error;
                } catch {
                    // Non-JSON error body; keep the generic message.
                }

                throw new Error(detail);
            }

            return { finalUrl, assetType };
        },
    });
}

/**
 * 🔀 Mutation: Toggles the follow connection status between user handles via the backend API
 */
export function useToggleFollowMutation(username) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ targetId }) => {
            const idToUse = targetId || username;
            return apiFetch('/api/v1/relationships/toggle', {
                method: 'POST',
                body: JSON.stringify({
                    target_id: idToUse,
                    type: 'follow',
                }),
            });
        },
        onSuccess: () => {
            // Flash queries in parallel to trigger fresh data hydration layouts instantly
            if (username) {
                queryClient.invalidateQueries({ queryKey: ['profile', username] });
                queryClient.invalidateQueries({ queryKey: ['profile', username, 'timeline-stream'] });
            }
            queryClient.invalidateQueries({ queryKey: ['profile'] });
            queryClient.invalidateQueries({ queryKey: ['timeline'] });
            queryClient.invalidateQueries({ queryKey: ['user', 'me'] });
        },
    });
}

/**
 * 📡 Infinite Query: Pulls a user's connections roster (followers or following)
 * @param {string} username - Target user handle
 * @param {string} connectionType - 'followers' or 'following'
 */
export function useProfileConnectionsQuery(username, connectionType) {
    return useInfiniteQuery({
        queryKey: ['profile', username, 'connections', connectionType],
        queryFn: async ({ pageParam = null }) => {
            const maxIdParam = pageParam ? `?max_id=${pageParam}` : '';
            const res = await apiFetch(`/api/v1/accounts/${username}/${connectionType}${maxIdParam}`);
            return res?.data || res; // Expects shape: { accounts: [...], next_cursor: "ULID" }
        },
        getNextPageParam: (lastPage) => lastPage?.next_cursor || undefined,
        initialPageParam: null,
        enabled: !!username && (connectionType === 'followers' || connectionType === 'following'),
    });
}

