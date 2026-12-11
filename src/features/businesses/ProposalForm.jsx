// src/features/businesses/ProposalForm.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, X } from 'lucide-react';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useUnsavedChanges } from '../events/hooks/useUnsavedChanges';
import { UnsavedChangesDialog } from '../events/components/UnsavedChangesDialog';
import { BusinessCoverPicker } from './components/BusinessCoverPicker';
import {
    PROPOSAL_CATEGORIES,
    PROPOSAL_DECISION_MODELS,
    PROPOSAL_OWNERSHIP_MODELS,
    useProposalForm
} from './hooks/useProposalForm';
import { cn } from '@/lib/utils';

const Field = ({ label, error, children, className }) => (
    <div className={className}>
        <label className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-text-secondary">{label}</label>
        {children}
        {error && <p className="mt-1 text-xs font-semibold text-rose-500">{error}</p>}
    </div>
);

const inputClass = (error) =>
    cn(
        'min-h-[44px] w-full rounded-xl border bg-surface-container-low px-4 py-3 text-sm font-medium text-text-primary focus:border-primary-container focus:outline-none',
        error ? 'border-rose-500' : 'border-border'
    );

export function ProposalForm({ mode = 'create', initialProposalData = null, proposalId = null }) {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const { form, setField, errors, isDirty, isSubmitting, submit } = useProposalForm({
        mode,
        initialProposalData,
        proposalId,
        user
    });
    const [serverError, setServerError] = useState('');
    const backTarget = mode === 'edit'
        ? `/proposals/${proposalId || initialProposalData?.id}`
        : '/businesses';
    const { isPromptOpen, requestNavigation, keepEditing, discardChanges } = useUnsavedChanges({
        isDirty,
        isSubmitting
    });

    const handleSubmit = async (event) => {
        event?.preventDefault();
        setServerError('');
        const result = await submit();
        if (result.ok) {
            const id = result.data?.id || result.data?.proposal?.id;
            navigate(id ? `/proposals/${id}` : '/businesses');
            return;
        }
        setServerError(result.message || 'Please correct the highlighted fields.');
    };

    return (
        <div className="mx-auto max-w-[1280px] px-4 md:px-0 pb-24 md:pb-8 text-left">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => requestNavigation(() => navigate(backTarget))}
                    className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-text-secondary hover:text-text-primary cursor-pointer"
                >
                    <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => requestNavigation(() => navigate(backTarget))}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border px-4 text-xs font-black uppercase tracking-wider text-text-secondary hover:text-text-primary cursor-pointer"
                    >
                        <X className="h-4 w-4" /> Cancel
                    </button>
                    <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleSubmit}
                        data-testid="submit-proposal-btn"
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary-container px-4 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50 cursor-pointer"
                    >
                        <Save className="h-4 w-4" />
                        {mode === 'edit' ? 'Save Changes' : 'Publish Proposal'}
                    </button>
                </div>
            </div>

            <div className="mb-5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary break-words">
                    {mode === 'edit' ? 'Edit Business Proposal' : 'Propose a Community Business'}
                </h1>
                <p className="mt-1 text-sm text-text-secondary">
                    Shape a co-op or community enterprise and gather neighbor endorsements.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-5">
                    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
                        <h2 className="font-mono text-xs font-black uppercase tracking-widest text-text-secondary">Proposal overview</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Proposal Title *" error={errors.title} className="sm:col-span-2">
                                <input value={form.title} onChange={(e) => setField('title', e.target.value)} className={inputClass(errors.title)} />
                            </Field>
                            <Field label="Category *" error={errors.category}>
                                <select value={form.category} onChange={(e) => setField('category', e.target.value)} className={inputClass(errors.category)}>
                                    {PROPOSAL_CATEGORIES.map((value) => <option key={value} value={value}>{value}</option>)}
                                </select>
                            </Field>
                            <Field label="Target Location *" error={errors.targetLocation}>
                                <input value={form.targetLocation} onChange={(e) => setField('targetLocation', e.target.value)} placeholder="e.g. East Austin" className={inputClass(errors.targetLocation)} />
                            </Field>
                            {form.category === 'Other' && (
                                <Field label="Custom Proposal Category *" error={errors.customCategory} className="sm:col-span-2">
                                    <input
                                        maxLength={40}
                                        value={form.customCategory}
                                        onChange={(e) => setField('customCategory', e.target.value)}
                                        placeholder="e.g. Repair Café Network"
                                        className={inputClass(errors.customCategory)}
                                    />
                                </Field>
                            )}
                            <Field label="Description *" error={errors.description} className="sm:col-span-2">
                                <textarea
                                    rows={4}
                                    value={form.description}
                                    onChange={(e) => setField('description', e.target.value)}
                                    className={cn(inputClass(errors.description), 'min-h-[120px] resize-y')}
                                />
                            </Field>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
                        <h2 className="font-mono text-xs font-black uppercase tracking-widest text-text-secondary">Governance &amp; momentum</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Endorsement Threshold *" error={errors.endorsementThreshold}>
                                <input type="number" min="1" value={form.endorsementThreshold} onChange={(e) => setField('endorsementThreshold', e.target.value)} className={inputClass(errors.endorsementThreshold)} />
                            </Field>
                            <Field label="Initiative Status">
                                <select value={form.initiativeStatus} onChange={(e) => setField('initiativeStatus', e.target.value)} className={inputClass()}>
                                    {['Seeking support', 'In development', 'Ready to launch'].map((value) => <option key={value} value={value}>{value}</option>)}
                                </select>
                            </Field>
                            <Field label="Ownership Model">
                                <select value={form.ownershipModel} onChange={(e) => setField('ownershipModel', e.target.value)} className={inputClass()}>
                                    {PROPOSAL_OWNERSHIP_MODELS.map((value) => <option key={value} value={value}>{value}</option>)}
                                </select>
                            </Field>
                            <Field label="Decision Model">
                                <select value={form.decisionModel} onChange={(e) => setField('decisionModel', e.target.value)} className={inputClass()}>
                                    {PROPOSAL_DECISION_MODELS.map((value) => <option key={value} value={value}>{value}</option>)}
                                </select>
                            </Field>
                            <Field label="Looking For" className="sm:col-span-2">
                                <input value={form.lookingForTags} onChange={(e) => setField('lookingForTags', e.target.value)} placeholder="Skills, funding, partners" className={inputClass()} />
                            </Field>
                            <Field label="Milestones" className="sm:col-span-2">
                                <textarea
                                    rows={3}
                                    value={form.milestones}
                                    onChange={(e) => setField('milestones', e.target.value)}
                                    placeholder="Deployment phases, partners, governance milestones"
                                    className={cn(inputClass(), 'min-h-[100px] resize-y')}
                                />
                            </Field>
                        </div>
                    </section>
                </div>

                <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                    <BusinessCoverPicker
                        mode="proposal"
                        category={form.category}
                        title={form.title}
                        imageUrl={form.imageUrl}
                        imageFile={form.imageFile}
                        onFileChange={(file) => setField('imageFile', file)}
                        onUrlChange={(url) => setField('imageUrl', url)}
                        error={errors.image}
                        testId="proposal-image-input"
                    />
                    {serverError && (
                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-400">
                            {serverError}
                        </div>
                    )}
                </aside>
            </form>

            <UnsavedChangesDialog open={isPromptOpen} onKeepEditing={keepEditing} onDiscard={discardChanges} />
        </div>
    );
}
