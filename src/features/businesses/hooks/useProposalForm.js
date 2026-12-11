// src/features/businesses/hooks/useProposalForm.js
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCreateProposal, useUpdateProposal } from '../useProposalsFeature';
import { uploadProfileImageToR2 } from '../../../utils/uploadMedia';
import { optimizeImage, validateImageFile } from '../../../utils/imageProcessing';

export const PROPOSAL_CATEGORIES = [
    'Food & Beverage',
    'Grocery Store',
    'Healthcare',
    'Transportation',
    'Retail & Crafts',
    'Fitness & Wellness',
    'Beauty & Personal Care',
    'Agriculture',
    'Cleaning Services',
    'Movers',
    'Technology',
    'Professional Services',
    'Legal Services',
    'Tax Services',
    'Manufacturing',
    'Construction',
    'Housing',
    'Energy',
    'Education',
    'Other'
];

export const PROPOSAL_OWNERSHIP_MODELS = [
    'Worker-Owned Co-op',
    'Consumer Co-op',
    'Multi-Stakeholder Co-op',
    'Community Land Trust',
    'Nonprofit',
    'Other'
];

export const PROPOSAL_DECISION_MODELS = [
    'One member, one vote',
    'Consensus with quorum',
    'Board with member approval',
    'Steward council'
];

export const DEFAULT_PROPOSAL_FORM = {
    title: '',
    description: '',
    category: 'Technology',
    customCategory: '',
    targetLocation: '',
    endorsementThreshold: '25',
    ownershipModel: 'Worker-Owned Co-op',
    decisionModel: 'Consensus with quorum',
    initiativeStatus: 'Seeking support',
    lookingForTags: '',
    milestones: '',
    imageFile: null,
    imageUrl: ''
};

const hydrate = (proposal) => {
    if (!proposal) return { ...DEFAULT_PROPOSAL_FORM };
    const meta = proposal.metadata || {};
    return {
        ...DEFAULT_PROPOSAL_FORM,
        title: proposal.title || proposal.name || '',
        description: proposal.description || '',
        category: proposal.category && String(proposal.category).toLowerCase() === 'other'
            ? 'Other'
            : proposal.category || 'Technology',
        customCategory: proposal.custom_category || meta.custom_category || '',
        targetLocation: meta.location || proposal.location || '',
        endorsementThreshold: String(meta.endorsement_threshold || proposal.endorsement_threshold || 25),
        ownershipModel: meta.cooperative_model || meta.ownership_model || proposal.ownership_model || 'Worker-Owned Co-op',
        decisionModel: meta.decision_model || proposal.decision_model || 'Consensus with quorum',
        initiativeStatus: proposal.status || meta.status || 'Seeking support',
        lookingForTags: meta.looking_for || '',
        milestones: meta.project_milestones || '',
        imageUrl: proposal.image || proposal.profile_image_url || proposal.cover_image_url || ''
    };
};

export const validateProposalForm = (form) => {
    const errors = {};
    if (!form.title.trim()) errors.title = 'Proposal title is required.';
    if (!form.description.trim()) errors.description = 'Description is required.';
    if (!form.targetLocation.trim()) errors.targetLocation = 'Target location is required.';
    if (!form.endorsementThreshold || Number(form.endorsementThreshold) < 1) {
        errors.endorsementThreshold = 'Endorsement threshold must be at least 1.';
    }
    if (form.category === 'Other' && !form.customCategory.trim()) {
        errors.customCategory = 'Custom proposal category is required.';
    }
    if (form.customCategory.length > 40) {
        errors.customCategory = 'Custom proposal category must be 40 characters or fewer.';
    }
    if (form.imageFile) {
        const imageError = validateImageFile(form.imageFile);
        if (imageError) errors.image = imageError;
    }
    return errors;
};

const serialize = (form, user) => {
    const threshold = Math.max(1, parseInt(form.endorsementThreshold, 10) || 25);
    const isOther = form.category === 'Other';
    const customCategory = isOther ? form.customCategory.trim() : null;
    const location = form.targetLocation.trim();

    return {
        name: form.title.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        category: isOther ? 'other' : form.category,
        custom_category: customCategory,
        location,
        address: location,
        city: user?.city_name || '',
        state: user?.state || '',
        status: form.initiativeStatus,
        endorsement_threshold: threshold,
        endorsementThreshold: threshold,
        ownership_model: form.ownershipModel,
        decision_model: form.decisionModel,
        metadata: {
            custom_category: customCategory,
            location,
            endorsement_threshold: threshold,
            endorsement_quorum: threshold,
            cooperative_model: form.ownershipModel,
            ownership_model: form.ownershipModel,
            decision_model: form.decisionModel,
            status: form.initiativeStatus,
            looking_for: form.lookingForTags.trim(),
            project_milestones: form.milestones.trim(),
            state: user?.state || '',
            city: user?.city_name || ''
        }
    };
};

export function useProposalForm({ mode = 'create', initialProposalData = null, proposalId = null, user = null }) {
    const createMutation = useCreateProposal();
    const updateMutation = useUpdateProposal(proposalId || initialProposalData?.id);
    const [form, setForm] = useState(DEFAULT_PROPOSAL_FORM);
    const [baseline, setBaseline] = useState(JSON.stringify(DEFAULT_PROPOSAL_FORM));
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (mode !== 'edit' || !initialProposalData?.id) return;
        /* eslint-disable react-hooks/set-state-in-effect */
        const hydrated = hydrate(initialProposalData);
        setForm(hydrated);
        setBaseline(JSON.stringify(hydrated));
        setErrors({});
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, initialProposalData?.id]);

    const setField = useCallback((field, value) => {
        setForm((previous) => ({ ...previous, [field]: value }));
        setErrors((previous) => {
            if (!previous[field] && !previous.image) return previous;
            const next = { ...previous };
            delete next[field];
            delete next.image;
            return next;
        });
    }, []);

    const isDirty = JSON.stringify(form) !== baseline;
    const errorsLive = useMemo(() => validateProposalForm(form), [form]);

    const submit = async () => {
        const validation = validateProposalForm(form);
        if (Object.keys(validation).length) {
            setErrors(validation);
            return { ok: false, errors: validation };
        }

        setIsSubmitting(true);
        try {
            let imageUrl = form.imageUrl.trim();
            if (form.imageFile) {
                const optimized = await optimizeImage(form.imageFile);
                imageUrl = await uploadProfileImageToR2(optimized, 'proposal');
            }

            const base = serialize(form, user);
            const payload = {
                ...base,
                image: imageUrl || null,
                profile_image_url: imageUrl || null,
                metadata: {
                    ...base.metadata,
                    image: imageUrl || null,
                    profile_image_url: imageUrl || null
                }
            };

            const mutation = mode === 'edit' ? updateMutation : createMutation;
            const data = await mutation.mutateAsync(payload);
            setBaseline(JSON.stringify(form));
            return { ok: true, data };
        } catch (error) {
            return { ok: false, message: error?.message || 'Unable to save proposal.' };
        } finally {
            setIsSubmitting(false);
        }
    };

    return { form, setField, errors, errorsLive, isDirty, isSubmitting, submit, setForm };
}
