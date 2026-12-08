// src/pages/admin/RoleVerificationPanel.jsx
import { useState } from 'react';
import { Loader2, ShieldCheck, ExternalLink, FileText, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    useAdminRoleVerificationsQuery,
    useDecideRoleVerification,
} from '../../features/verification/useVerificationFeature';

const STATUS_FILTERS = [
    { id: 'pending', label: 'Pending' },
    { id: 'needs_revision', label: 'Needs Revision' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
    { id: '', label: 'All' },
];

const STATUS_TONE = {
    pending: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    approved: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    needs_revision: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    rejected: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

export function RoleVerificationPanel() {
    const [statusFilter, setStatusFilter] = useState('pending');
    const [notesById, setNotesById] = useState({});
    const { applications, applicationsLoading, applicationsError, refetchApplications } =
        useAdminRoleVerificationsQuery(statusFilter);
    const decideMutation = useDecideRoleVerification();

    const handleDecision = (application, decision) => {
        decideMutation.mutate(
            {
                id: application.id,
                decision,
                notes: notesById[application.id] || '',
            },
            {
                onSuccess: () => {
                    setNotesById((prev) => ({ ...prev, [application.id]: '' }));
                    refetchApplications?.();
                },
            }
        );
    };

    return (
        <div className="space-y-5 text-left font-sans">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border pb-4">
                <div>
                    <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container font-mono">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verification Review Desk
                    </div>
                    <h2 className="text-2xl font-black text-text-primary tracking-tight mt-1">
                        Role Verifications
                    </h2>
                    <p className="text-sm text-text-secondary mt-1 max-w-xl">
                        Inspect submitted credentials, web links, and documents. Approving grants the verified badge; rejecting or requesting revision leaves the active badge unchanged.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => refetchApplications?.()}
                    className="rounded-xl border border-border bg-card px-3.5 py-2 text-[10px] font-black uppercase tracking-wider text-text-secondary hover:text-text-primary cursor-pointer font-mono"
                >
                    Refresh
                </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {STATUS_FILTERS.map((filter) => (
                    <button
                        key={filter.id || 'all'}
                        type="button"
                        onClick={() => setStatusFilter(filter.id)}
                        className={cn(
                            'rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer',
                            statusFilter === filter.id
                                ? 'border-primary-container bg-primary-container text-white'
                                : 'border-border bg-card text-text-secondary hover:text-text-primary'
                        )}
                    >
                        {filter.label}
                    </button>
                ))}
            </div>

            {applicationsLoading ? (
                <div className="flex items-center gap-2 text-xs font-mono text-text-secondary">
                    <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
                    Loading role applications…
                </div>
            ) : applicationsError ? (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Could not load role verification applications.
                </div>
            ) : applications.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-text-secondary">
                    No applications in this queue.
                </div>
            ) : (
                <div className="space-y-3">
                    {applications.map((application) => {
                        const user = application.user || {};
                        const credentials = application.credentials_data || {};
                        const pending = application.status === 'pending';
                        return (
                            <article key={application.id} className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-sm font-black text-text-primary truncate">
                                                @{user.username || 'member'}
                                            </h3>
                                            <span className="rounded-full border border-primary-container/25 bg-primary-container/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-primary-container">
                                                {String(application.requested_role || '').replace(/_/g, ' ')}
                                            </span>
                                            <span className={cn('rounded-full border px-2 py-0.5 text-[9px] font-black uppercase tracking-wider', STATUS_TONE[application.status])}>
                                                {String(application.status || '').replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-text-secondary mt-1">
                                            Submitted {application.inserted_at ? new Date(application.inserted_at).toLocaleString() : 'recently'}
                                            {application.provider ? ` · provider: ${application.provider}` : ''}
                                        </p>
                                    </div>
                                    {pending && (
                                        <div className="flex flex-wrap gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                disabled={decideMutation.isPending}
                                                onClick={() => handleDecision(application, 'approve')}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                                            </button>
                                            <button
                                                type="button"
                                                disabled={decideMutation.isPending}
                                                onClick={() => handleDecision(application, 'needs_revision')}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" /> Revision
                                            </button>
                                            <button
                                                type="button"
                                                disabled={decideMutation.isPending}
                                                onClick={() => handleDecision(application, 'reject')}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                                            >
                                                <XCircle className="w-3.5 h-3.5" /> Reject
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="rounded-xl border border-border bg-surface-container-low p-3 space-y-1">
                                        <p className="text-[9px] font-black uppercase tracking-widest text-text-secondary font-mono">Credentials</p>
                                        {Object.entries(credentials).filter(([, value]) => value).length > 0 ? (
                                            Object.entries(credentials).filter(([, value]) => value).map(([key, value]) => (
                                                <p key={key} className="text-xs text-text-primary">
                                                    <span className="font-bold capitalize">{key.replace(/_/g, ' ')}:</span> {String(value)}
                                                </p>
                                            ))
                                        ) : (
                                            <p className="text-xs text-text-secondary">No credential fields supplied.</p>
                                        )}
                                    </div>

                                    <div className="rounded-xl border border-border bg-surface-container-low p-3 space-y-1.5">
                                        <p className="text-[9px] font-black uppercase tracking-widest text-text-secondary font-mono">Reference Links</p>
                                        {(application.reference_links || []).length > 0 ? (
                                            (application.reference_links || []).map((link, index) => (
                                                <a
                                                    key={`${application.id}-link-${index}`}
                                                    href={link}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="flex items-center gap-1.5 text-xs text-primary-container hover:underline break-all"
                                                >
                                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                                    {link}
                                                </a>
                                            ))
                                        ) : (
                                            <p className="text-xs text-text-secondary">No links supplied.</p>
                                        )}
                                    </div>
                                </div>

                                <div className="rounded-xl border border-border bg-surface-container-low p-3 space-y-1.5">
                                    <p className="text-[9px] font-black uppercase tracking-widest text-text-secondary font-mono">Documents</p>
                                    {(application.document_urls || []).length > 0 ? (
                                        <div className="flex flex-wrap gap-2">
                                            {(application.document_urls || []).map((url, index) => (
                                                <a
                                                    key={`${application.id}-doc-${index}`}
                                                    href={url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[10px] font-bold text-text-primary hover:border-primary-container/40"
                                                >
                                                    <FileText className="w-3.5 h-3.5 text-primary-container" />
                                                    Document {index + 1}
                                                </a>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-text-secondary">No documents supplied.</p>
                                    )}
                                </div>

                                {application.admin_notes && (
                                    <div className="rounded-xl border border-border bg-surface-container-low p-3">
                                        <p className="text-[9px] font-black uppercase tracking-widest text-text-secondary font-mono">Decision Notes</p>
                                        <p className="text-xs text-text-primary mt-1">{application.admin_notes}</p>
                                    </div>
                                )}

                                {pending && (
                                    <textarea
                                        value={notesById[application.id] || ''}
                                        onChange={(event) => setNotesById((prev) => ({ ...prev, [application.id]: event.target.value }))}
                                        rows={2}
                                        placeholder="Optional admin feedback shown to the applicant…"
                                        className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-xs text-text-primary outline-none focus:border-primary-container resize-none"
                                    />
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default RoleVerificationPanel;
