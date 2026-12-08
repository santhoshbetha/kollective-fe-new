// src/features/verification/RoleVerificationForm.jsx
import { useRef, useState } from 'react';
import { BadgeCheck, CheckCircle2, FileUp, Link2, Loader2, ShieldCheck, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    uploadVerificationDocument,
    useSubmitRoleApplication,
} from './useVerificationFeature';

const ROLE_CONFIG = {
    scholar: {
        label: 'Scholar / Researcher',
        badge: 'Scholar',
        credentialLabel: 'University, institution, or research affiliation',
        credentialPlaceholder: 'e.g. Department of Sociology, University of Texas',
        linkLabel: 'ORCID, faculty profile, or publication URLs',
        linkPlaceholder: 'https://orcid.org/0000-0002-1825-0001\nhttps://scholar.example.edu/profile',
        documentLabel: 'Faculty ID, institutional letter, or credential PDF',
    },
    journalist: {
        label: 'Independent Journalist',
        badge: 'Independent Journalist',
        credentialLabel: 'Publication, outlet, or freelance desk',
        credentialPlaceholder: 'e.g. The Texas Tribune — freelance correspondent',
        linkLabel: 'Published article / byline URLs',
        linkPlaceholder: 'https://outlet.example.com/byline/your-name',
        documentLabel: 'Press pass, byline proof, or editor letter',
    },
    organization: {
        label: 'News Organization',
        badge: 'News Organization',
        credentialLabel: 'Newsroom / press organization name',
        credentialPlaceholder: 'e.g. East Austin Community Press',
        linkLabel: 'Official newsroom domain or press page',
        linkPlaceholder: 'https://newsroom.example.org/about',
        documentLabel: 'Newsroom registration, masthead, or authorization letter',
    },
    activist: {
        label: 'Frontline Activist',
        badge: 'Frontline Activist',
        credentialLabel: 'Union, campaign, or community affiliation',
        credentialPlaceholder: 'e.g. Central Texas Tenant Union — steward',
        linkLabel: 'Public campaign, union, or action links',
        linkPlaceholder: 'https://campaign.example.org/our-demands',
        documentLabel: 'Proof of action, union letter, or campaign document',
    },
};

const STATUS_META = {
    pending: { label: 'Pending Admin Review', tone: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
    approved: { label: 'Approved', tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
    needs_revision: { label: 'Needs Revision', tone: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300' },
    rejected: { label: 'Rejected', tone: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300' },
};

export function RoleVerificationForm({
    role,
    onSubmitted,
    onCancel,
    existingApplication = null,
    className = '',
}) {
    const config = ROLE_CONFIG[role] || ROLE_CONFIG.scholar;
    const submitMutation = useSubmitRoleApplication();
    const fileInputRef = useRef(null);

    const [credential, setCredential] = useState('');
    const [roleTitle, setRoleTitle] = useState('');
    const [notes, setNotes] = useState('');
    const [linksText, setLinksText] = useState('');
    const [documents, setDocuments] = useState([]);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const sameRoleApplication =
        existingApplication && existingApplication.requested_role === role
            ? existingApplication
            : null;
    const locked =
        sameRoleApplication &&
        ['pending', 'approved'].includes(sameRoleApplication.status);
    const statusMeta = sameRoleApplication ? STATUS_META[sameRoleApplication.status] : null;

    const addDocuments = (fileList) => {
        const acceptedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
        const next = [];
        Array.from(fileList || []).forEach((file) => {
            if (!acceptedTypes.includes(file.type)) {
                setError(`${file.name}: only PDF, JPG, and PNG documents are supported.`);
                return;
            }
            if (file.size > 10 * 1024 * 1024) {
                setError(`${file.name}: document exceeds the 10MB limit.`);
                return;
            }
            next.push({
                id: `${file.name}-${file.size}-${file.lastModified}-${next.length}`,
                file,
            });
        });
        if (next.length > 0) {
            setError('');
            setDocuments((prev) => [...prev, ...next]);
        }
    };

    const handleFileSelect = (event) => {
        addDocuments(event.target.files);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleDrop = (event) => {
        event.preventDefault();
        addDocuments(event.dataTransfer.files);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');
        setSuccess('');

        const links = linksText
            .split(/[\n,]+/)
            .map((value) => value.trim())
            .filter(Boolean);

        if (!credential.trim()) {
            setError('Add your credential or affiliation details.');
            return;
        }
        if (links.length === 0) {
            setError('Add at least one supporting web link.');
            return;
        }
        if (documents.length === 0) {
            setError('Upload at least one supporting document.');
            return;
        }

        try {
            const documentUrls = [];
            for (const item of documents) {
                const url = await uploadVerificationDocument(item.file);
                if (url) documentUrls.push(url);
            }

            if (documentUrls.length === 0) {
                throw new Error('No documents were uploaded successfully.');
            }

            await submitMutation.mutateAsync({
                requested_role: role,
                credentials_data: {
                    affiliation: credential.trim(),
                    title: roleTitle.trim(),
                    notes: notes.trim(),
                },
                reference_links: links,
                document_urls: documentUrls,
            });

            setSuccess('Application submitted. Your current badge stays unchanged until admin approval.');
            setCredential('');
            setRoleTitle('');
            setNotes('');
            setLinksText('');
            setDocuments([]);
            onSubmitted?.();
        } catch (err) {
            setError(err?.message || 'Could not submit your verification application.');
        }
    };

    if (locked) {
        return (
            <div className={cn('rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3', className)}>
                <div className="flex items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-primary-container" />
                    <h3 className="text-sm font-black uppercase tracking-wider text-text-primary font-mono">
                        {config.label} Verification
                    </h3>
                </div>
                <span className={cn('inline-flex rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider', statusMeta?.tone)}>
                    {statusMeta?.label || 'Pending Admin Review'}
                </span>
                <p className="text-xs text-text-secondary leading-relaxed">
                    Your application is stored with your submitted credentials, links, and documents. Your active badge will only change after an administrator approves it.
                </p>
                {sameRoleApplication?.admin_notes && (
                    <p className="rounded-xl border border-border bg-surface-container-low p-3 text-xs text-text-primary">
                        <span className="font-bold block mb-1 font-mono uppercase tracking-wider text-[10px] text-text-secondary">Admin feedback</span>
                        {sameRoleApplication.admin_notes}
                    </p>
                )}
            </div>
        );
    }

    return (
        <div className={cn('rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5', className)}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary-container font-mono">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Role Verification
                    </div>
                    <h3 className="text-lg font-black text-text-primary tracking-tight mt-1">
                        Apply for {config.label}
                    </h3>
                    <p className="text-xs text-text-secondary mt-1 leading-relaxed max-w-xl">
                        Submit credential details, supporting links, and a document. An admin reviews the package before the {config.badge} badge is granted.
                    </p>
                </div>
                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        aria-label="Cancel verification"
                        className="p-2 rounded-xl border border-border bg-surface-container-low text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>

            {statusMeta && (
                <div className={cn('rounded-xl border px-3.5 py-2.5 text-xs font-semibold space-y-1', statusMeta.tone)}>
                    <span className="font-black uppercase tracking-wider text-[10px] block">{statusMeta.label}</span>
                    {sameRoleApplication?.admin_notes && <span className="block">{sameRoleApplication.admin_notes}</span>}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary font-mono">
                        {config.credentialLabel} *
                    </label>
                    <input
                        value={credential}
                        onChange={(event) => setCredential(event.target.value)}
                        placeholder={config.credentialPlaceholder}
                        className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary font-mono">
                            Role / Title (optional)
                        </label>
                        <input
                            value={roleTitle}
                            onChange={(event) => setRoleTitle(event.target.value)}
                            placeholder="e.g. Associate Professor, Staff Reporter"
                            className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary font-mono">
                            Context notes (optional)
                        </label>
                        <input
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            placeholder="Anything the review desk should know"
                            className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary font-mono inline-flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5" />
                        {config.linkLabel} *
                    </label>
                    <textarea
                        value={linksText}
                        onChange={(event) => setLinksText(event.target.value)}
                        rows={3}
                        placeholder={config.linkPlaceholder}
                        className="w-full rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary-container resize-none"
                    />
                    <p className="text-[10px] text-text-secondary font-mono">One URL per line.</p>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary font-mono inline-flex items-center gap-1.5">
                        <FileUp className="w-3.5 h-3.5" />
                        {config.documentLabel} *
                    </label>

                    <input
                        ref={fileInputRef}
                        data-testid="verification-document-input"
                        type="file"
                        accept=".pdf,application/pdf,image/jpeg,image/png"
                        multiple
                        className="hidden"
                        onChange={handleFileSelect}
                    />

                    <div
                        data-testid="verification-document-dropzone"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl border-2 border-dashed border-border bg-surface-container-low p-4 text-center cursor-pointer hover:border-primary-container/40 transition-colors"
                    >
                        <FileUp className="w-5 h-5 text-primary-container mx-auto mb-1.5" />
                        <p className="text-xs font-bold text-text-primary">Drop a PDF/JPG/PNG here or click to browse</p>
                        <p className="text-[10px] text-text-secondary mt-0.5 font-mono">Up to 10MB per document</p>
                    </div>

                    {documents.length > 0 && (
                        <div className="space-y-1.5">
                            {documents.map((item) => (
                                <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-container-low px-3 py-2 text-xs">
                                    <span className="truncate text-text-primary font-medium">{item.file.name}</span>
                                    <button
                                        type="button"
                                        onClick={() => setDocuments((prev) => prev.filter((doc) => doc.id !== item.id))}
                                        className="p-1 rounded-md text-text-secondary hover:text-rose-500 cursor-pointer"
                                        aria-label={`Remove ${item.file.name}`}
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {error && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {success}
                    </div>
                )}

                <div className="flex justify-end gap-2">
                    <button
                        type="submit"
                        disabled={submitMutation.isPending}
                        className="inline-flex items-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                        {submitMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                        {submitMutation.isPending ? 'Submitting…' : 'Submit for Admin Review'}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default RoleVerificationForm;
