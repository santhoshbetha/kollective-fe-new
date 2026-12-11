// src/features/businesses/BusinessForm.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, X, Plus } from 'lucide-react';
import { useUnsavedChanges } from '../events/hooks/useUnsavedChanges';
import { UnsavedChangesDialog } from '../events/components/UnsavedChangesDialog';
import { BusinessCoverPicker } from './components/BusinessCoverPicker';
import { BusinessGalleryManager } from './components/BusinessGalleryManager';
import {
    BUSINESS_CATEGORIES,
    LEGAL_STRUCTURES,
    useBusinessForm
} from './hooks/useBusinessForm';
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

export function BusinessForm({ mode = 'create', initialBusinessData = null, businessId = null }) {
    const navigate = useNavigate();
    const { form, setField, errors, isDirty, isSubmitting, submit } = useBusinessForm({
        mode,
        initialBusinessData,
        businessId
    });
    const [tagInput, setTagInput] = useState('');
    const [serverError, setServerError] = useState('');
    const backTarget = mode === 'edit' ? `/businesses/${businessId || initialBusinessData?.id}` : '/businesses';
    const { isPromptOpen, requestNavigation, keepEditing, discardChanges } = useUnsavedChanges({
        isDirty,
        isSubmitting
    });

    const addTag = () => {
        const tag = tagInput.trim();
        if (!tag || form.serviceTags.includes(tag)) return;
        setField('serviceTags', [...form.serviceTags, tag]);
        setTagInput('');
    };

    const handleSubmit = async (event) => {
        event?.preventDefault();
        setServerError('');
        const result = await submit();
        if (result.ok) {
            const id = result.data?.id || result.data?.business?.id;
            navigate(mode === 'edit' ? (id ? `/businesses/${id}` : backTarget) : '/businesses');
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
                        data-testid="submit-business-btn"
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary-container px-4 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50 cursor-pointer"
                    >
                        <Save className="h-4 w-4" />
                        {mode === 'edit' ? 'Save Modifications' : 'Publish Business'}
                    </button>
                </div>
            </div>

            <div className="mb-5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary break-words">
                    {mode === 'edit' ? 'Edit Business Details' : 'Register a Business'}
                </h1>
                <p className="mt-1 text-sm text-text-secondary">
                    {mode === 'edit'
                        ? 'Update your directory listing, contact details, and imagery.'
                        : 'Add a community-owned enterprise to the local directory.'}
                </p>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-5">
                    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
                        <h2 className="font-mono text-xs font-black uppercase tracking-widest text-text-secondary">Business identity</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Business Name *" error={errors.name} className="sm:col-span-2">
                                <input name="name" value={form.name} onChange={(e) => setField('name', e.target.value)} className={inputClass(errors.name)} />
                            </Field>
                            <Field label="Category *" error={errors.category}>
                                <select name="category" value={form.category} onChange={(e) => setField('category', e.target.value)} className={inputClass(errors.category)}>
                                    {BUSINESS_CATEGORIES.map(({ key, label }) => (
                                        <option key={key} value={key}>{label}</option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Legal Structure *" error={errors.legalStructure}>
                                <select name="legalStructure" value={form.legalStructure} onChange={(e) => setField('legalStructure', e.target.value)} className={inputClass(errors.legalStructure)}>
                                    {LEGAL_STRUCTURES.map((value) => <option key={value} value={value}>{value}</option>)}
                                </select>
                            </Field>
                            {form.category === 'other' && (
                                <Field label="Custom Business Category *" error={errors.customCategory} className="sm:col-span-2">
                                    <input
                                        maxLength={40}
                                        value={form.customCategory}
                                        onChange={(e) => setField('customCategory', e.target.value)}
                                        placeholder="e.g. Community Print Shop"
                                        className={inputClass(errors.customCategory)}
                                    />
                                </Field>
                            )}
                            <Field label="Description *" error={errors.description} className="sm:col-span-2">
                                <textarea
                                    rows={4}
                                    name="description"
                                    value={form.description}
                                    onChange={(e) => setField('description', e.target.value)}
                                    className={cn(inputClass(errors.description), 'min-h-[120px] resize-y')}
                                />
                            </Field>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
                        <h2 className="font-mono text-xs font-black uppercase tracking-widest text-text-secondary">Contact &amp; location</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Street Address *" error={errors.streetAddress} className="sm:col-span-2">
                                <input name="address" value={form.streetAddress} onChange={(e) => setField('streetAddress', e.target.value)} className={inputClass(errors.streetAddress)} />
                            </Field>
                            <Field label="City *" error={errors.city}>
                                <input name="city" value={form.city} onChange={(e) => setField('city', e.target.value)} className={inputClass(errors.city)} />
                            </Field>
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="State *" error={errors.state}>
                                    <input name="state" value={form.state} onChange={(e) => setField('state', e.target.value)} className={inputClass(errors.state)} />
                                </Field>
                                <Field label="ZIP *" error={errors.zip}>
                                    <input name="zip" value={form.zip} onChange={(e) => setField('zip', e.target.value)} className={inputClass(errors.zip)} />
                                </Field>
                            </div>
                            <Field label="Phone *" error={errors.phone}>
                                <input name="phone" value={form.phone} onChange={(e) => setField('phone', e.target.value)} className={inputClass(errors.phone)} />
                            </Field>
                            <Field label="Email *" error={errors.email}>
                                <input type="email" name="email" value={form.email} onChange={(e) => setField('email', e.target.value)} className={inputClass(errors.email)} />
                            </Field>
                            <Field label="Website" error={errors.website} className="sm:col-span-2">
                                <input name="website" value={form.website} onChange={(e) => setField('website', e.target.value)} placeholder="https://" className={inputClass(errors.website)} />
                            </Field>
                            <Field label="Opening Time *" error={errors.hours}>
                                <input type="time" value={form.openingTime} onChange={(e) => setField('openingTime', e.target.value)} className={inputClass(errors.hours)} />
                            </Field>
                            <Field label="Closing Time *" error={errors.hours}>
                                <input type="time" value={form.closingTime} onChange={(e) => setField('closingTime', e.target.value)} className={inputClass(errors.hours)} />
                            </Field>
                            <Field label="Year Established">
                                <input inputMode="numeric" value={form.yearEstablished} onChange={(e) => setField('yearEstablished', e.target.value)} className={inputClass()} />
                            </Field>
                            <Field label="Employees">
                                <input inputMode="numeric" value={form.employeesRange} onChange={(e) => setField('employeesRange', e.target.value)} className={inputClass()} />
                            </Field>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-3">
                        <h2 className="font-mono text-xs font-black uppercase tracking-widest text-text-secondary">Services &amp; tags</h2>
                        <div className="flex flex-wrap gap-2">
                            {form.serviceTags.map((tag) => (
                                <button
                                    key={tag}
                                    type="button"
                                    onClick={() => setField('serviceTags', form.serviceTags.filter((item) => item !== tag))}
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-primary-container/25 bg-primary-container/10 px-3 text-xs font-bold text-primary-container"
                                >
                                    {tag} <X className="h-3 w-3" />
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                                placeholder="Add a service tag"
                                className={inputClass()}
                            />
                            <button type="button" onClick={addTag} className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-border px-4 text-xs font-bold text-text-secondary cursor-pointer">
                                <Plus className="h-4 w-4" /> Add
                            </button>
                        </div>
                    </section>

                    <BusinessGalleryManager
                        images={form.galleryImages}
                        files={form.galleryFiles}
                        onChangeImages={(value) => setField('galleryImages', value)}
                        onChangeFiles={(value) => setField('galleryFiles', value)}
                        error={errors.gallery}
                    />
                </div>

                <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                    <BusinessCoverPicker
                        mode="business"
                        category={form.category === 'other' ? form.customCategory : form.category}
                        title={form.name}
                        imageUrl={form.coverImageUrl}
                        imageFile={form.coverImageFile}
                        onFileChange={(file) => setField('coverImageFile', file)}
                        onUrlChange={(url) => setField('coverImageUrl', url)}
                        error={errors.coverImage}
                        testId="business-image-input"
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
