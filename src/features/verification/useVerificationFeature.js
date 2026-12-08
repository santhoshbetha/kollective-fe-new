// src/features/verification/useVerificationFeature.js
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

export function useMyRoleApplicationsQuery() {
    const { data, isPending, error } = useQuery({
        queryKey: ['verifications', 'mine'],
        queryFn: async () => {
            const res = await apiFetch('/verifications/role-applications');
            return res?.data || res || [];
        },
        staleTime: 30 * 1000,
    });

    return {
        applications: Array.isArray(data) ? data : [],
        applicationsLoading: isPending,
        applicationsError: error,
    };
}

export function useSubmitRoleApplication() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload) => {
            const res = await apiFetch('/verifications/role-applications', {
                method: 'POST',
                body: JSON.stringify({ application: payload }),
            });
            return res?.data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['verifications'] });
            queryClient.invalidateQueries({ queryKey: ['admin', 'role-verifications'] });
        },
    });
}

export function useActivateCitizenRole() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async () => {
            const res = await apiFetch('/verifications/citizen', { method: 'POST' });
            return res?.data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['verifications'] });
            queryClient.invalidateQueries({ queryKey: ['profile'] });
        },
    });
}

export function useAdminRoleVerificationsQuery(status = '') {
    const { data, isPending, error, refetch } = useQuery({
        queryKey: ['admin', 'role-verifications', status],
        queryFn: async () => {
            const query = status ? `?status=${encodeURIComponent(status)}` : '';
            const res = await apiFetch(`/admin/role-verifications${query}`);
            return res?.data || res || [];
        },
        staleTime: 20 * 1000,
    });

    return {
        applications: Array.isArray(data) ? data : [],
        applicationsLoading: isPending,
        applicationsError: error,
        refetchApplications: refetch,
    };
}

export function useDecideRoleVerification() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, decision, notes }) => {
            const res = await apiFetch(`/admin/role-verifications/${id}/decide`, {
                method: 'POST',
                body: JSON.stringify({ decision, notes }),
            });
            return res?.data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin', 'role-verifications'] });
            queryClient.invalidateQueries({ queryKey: ['verifications'] });
        },
    });
}

/**
 * Uploads a verification credential document through the same R2 presign
 * pipeline used by media attachments. Supports PDF / JPG / PNG.
 */
export async function uploadVerificationDocument(file) {
    if (!file) return null;

    const contentType = file.type || 'application/octet-stream';
    const filename = file.name || `verification_${Date.now()}`;

    const presignRes = await apiFetch(
        `/media/presign?filename=${encodeURIComponent(filename)}&content_type=${encodeURIComponent(contentType)}`
    );

    const uploadUrl = presignRes?.upload_url;
    const finalUrl = presignRes?.final_asset_url;
    if (!uploadUrl || !finalUrl) {
        throw new Error('Could not create a verification document upload ticket.');
    }

    const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
    });

    if (!uploadRes.ok) {
        throw new Error(`Document upload failed with status ${uploadRes.status}.`);
    }

    return finalUrl;
}
