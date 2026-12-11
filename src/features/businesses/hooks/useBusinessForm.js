// src/features/businesses/hooks/useBusinessForm.js
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCreateBusiness, useUpdateBusiness } from '../useBusinessesFeature';
import { uploadProfileImageToR2 } from '../../../utils/uploadMedia';
import { optimizeImage, validateImageFile } from '../../../utils/imageProcessing';
import { BUSINESS_GALLERY_LIMIT } from '../components/BusinessGalleryManager';

export const BUSINESS_CATEGORIES = [
    { key: 'food_beverage', label: 'Food & Beverage' },
    { key: 'technology', label: 'Technology' },
    { key: 'retail', label: 'Retail' },
    { key: 'services', label: 'Services' },
    { key: 'manufacturing', label: 'Manufacturing' },
    { key: 'construction', label: 'Construction' },
    { key: 'healthcare', label: 'Health & Wellness' },
    { key: 'education', label: 'Education' },
    { key: 'online', label: 'Online' },
    { key: 'agriculture', label: 'Agriculture' },
    { key: 'sustainable_energy', label: 'Sustainable Energy' },
    { key: 'infrastructure', label: 'Infrastructure' },
    { key: 'cooperative', label: 'Cooperative' },
    { key: 'other', label: 'Other' }
];

export const LEGAL_STRUCTURES = [
    'Cooperative',
    'Worker-Owned Co-op',
    'Community Land Trust',
    'Sole Proprietorship',
    'Partnership',
    'LLC',
    'Nonprofit'
];

const normalize = (value) => String(value || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

export const businessCategoryKey = (value) => {
    const token = normalize(value);
    const aliases = {
        food_and_beverage: 'food_beverage',
        health_and_wellness: 'healthcare',
        fitness_and_wellness: 'healthcare',
        sustainable_and_energy: 'sustainable_energy'
    };
    const key = aliases[token] || token;
    return BUSINESS_CATEGORIES.some((item) => item.key === key) ? key : 'other';
};

export const DEFAULT_BUSINESS_FORM = {
    name: '',
    category: 'food_beverage',
    customCategory: '',
    legalStructure: 'Cooperative',
    description: '',
    streetAddress: '',
    city: '',
    state: '',
    zip: '',
    phone: '',
    email: '',
    website: '',
    openingTime: '09:00',
    closingTime: '17:00',
    yearEstablished: '',
    employeesRange: '',
    serviceTags: [],
    coverImageFile: null,
    coverImageUrl: '',
    galleryImages: [],
    galleryFiles: []
};

const toTime = (value) => {
    const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
    return match ? `${match[1].padStart(2, '0')}:${match[2]}` : '';
};

const hydrate = (business) => {
    if (!business) return { ...DEFAULT_BUSINESS_FORM };
    const meta = business.metadata || {};
    const hours = business.hours || business.business_hours || meta.business_hours || meta.hours || '';
    const [opening, closing] = String(hours).split(/\s*-\s*/);

    return {
        ...DEFAULT_BUSINESS_FORM,
        name: business.name || '',
        category: businessCategoryKey(business.category),
        customCategory: business.custom_category || meta.custom_category || '',
        legalStructure: business.legal_structure || business.legalStructure || 'Cooperative',
        description: business.description || '',
        streetAddress: business.street || business.address || '',
        city: business.city || meta.city || '',
        state: business.state || meta.state || '',
        zip: business.zip || meta.zip || '',
        phone: business.phone || '',
        email: business.email || '',
        website: business.website || '',
        openingTime: toTime(opening) || '09:00',
        closingTime: toTime(closing) || '17:00',
        yearEstablished: String(business.year_established || business.established || ''),
        employeesRange: String(business.number_of_employees || business.employees || ''),
        serviceTags: business.services || business.tags || meta.services || [],
        coverImageUrl: business.profile_image_url || business.cover_image_url || business.image || '',
        galleryImages: business.images || business.gallery || meta.images || meta.gallery || []
    };
};

export const validateBusinessForm = (form) => {
    const errors = {};
    if (!form.name.trim()) errors.name = 'Business name is required.';
    if (!form.description.trim()) errors.description = 'Description is required.';
    if (!form.streetAddress.trim()) errors.streetAddress = 'Street address is required.';
    if (!form.city.trim()) errors.city = 'City is required.';
    if (!form.state.trim()) errors.state = 'State is required.';
    if (!form.zip.trim()) errors.zip = 'ZIP / postal code is required.';
    if (!form.email.trim()) errors.email = 'Email is required.';
    if (!form.phone.trim()) errors.phone = 'Phone is required.';
    if (form.category === 'other' && !form.customCategory.trim()) {
        errors.customCategory = 'Custom business category is required.';
    }
    if (form.customCategory.length > 40) {
        errors.customCategory = 'Custom business category must be 40 characters or fewer.';
    }
    if (form.closingTime <= form.openingTime) {
        errors.hours = 'Closing time must be after opening time.';
    }
    if (form.coverImageFile) {
        const coverError = validateImageFile(form.coverImageFile);
        if (coverError) errors.coverImage = coverError;
    }
    if (form.galleryFiles.length + form.galleryImages.length > BUSINESS_GALLERY_LIMIT) {
        errors.gallery = `You can add up to ${BUSINESS_GALLERY_LIMIT} gallery photos.`;
    }
    return errors;
};

const serialize = (form) => {
    const hours = `${form.openingTime} - ${form.closingTime}`;
    const category = form.category === 'other' ? 'other' : form.category;
    const customCategory = form.category === 'other' ? form.customCategory.trim() : null;

    return {
        name: form.name.trim(),
        category,
        custom_category: customCategory,
        legal_structure: form.legalStructure,
        legalStructure: form.legalStructure,
        description: form.description.trim(),
        street: form.streetAddress.trim(),
        address: `${form.streetAddress.trim()}, ${form.city.trim()}, ${form.state.trim()} ${form.zip.trim()}`,
        city: form.city.trim(),
        state: form.state.trim(),
        zip: form.zip.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),
        year_established: parseInt(form.yearEstablished, 10) || undefined,
        number_of_employees: parseInt(form.employeesRange, 10) || undefined,
        hours,
        business_hours: hours,
        services: form.serviceTags,
        tags: form.serviceTags,
        metadata: {
            custom_category: customCategory,
            business_hours: hours,
            services: form.serviceTags,
            tags: form.serviceTags,
            employee_range: form.employeesRange,
            established: parseInt(form.yearEstablished, 10) || undefined
        }
    };
};

export function useBusinessForm({ mode = 'create', initialBusinessData = null, businessId = null }) {
    const createMutation = useCreateBusiness();
    const updateMutation = useUpdateBusiness(businessId || initialBusinessData?.id);
    const [form, setForm] = useState(DEFAULT_BUSINESS_FORM);
    const [baseline, setBaseline] = useState(JSON.stringify(DEFAULT_BUSINESS_FORM));
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (mode !== 'edit' || !initialBusinessData?.id) return;
        /* eslint-disable react-hooks/set-state-in-effect */
        const hydrated = hydrate(initialBusinessData);
        setForm(hydrated);
        setBaseline(JSON.stringify(hydrated));
        setErrors({});
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, initialBusinessData?.id]);

    const setField = useCallback((field, value) => {
        setForm((previous) => ({ ...previous, [field]: value }));
        setErrors((previous) => {
            if (!previous[field] && !previous.hours && !previous.gallery && !previous.coverImage) return previous;
            const next = { ...previous };
            delete next[field];
            delete next.hours;
            delete next.gallery;
            delete next.coverImage;
            return next;
        });
    }, []);

    const isDirty = JSON.stringify(form) !== baseline;
    const errorsLive = useMemo(() => validateBusinessForm(form), [form]);

    const submit = async () => {
        const validation = validateBusinessForm(form);
        if (Object.keys(validation).length) {
            setErrors(validation);
            return { ok: false, errors: validation };
        }

        setIsSubmitting(true);
        try {
            let coverImageUrl = form.coverImageUrl.trim();
            if (form.coverImageFile) {
                const optimized = await optimizeImage(form.coverImageFile);
                coverImageUrl = await uploadProfileImageToR2(optimized, 'business');
            }

            const gallery = [...form.galleryImages];
            for (const file of form.galleryFiles) {
                const optimized = await optimizeImage(file);
                const uploaded = await uploadProfileImageToR2(optimized, 'business');
                if (typeof uploaded === 'string' && uploaded) gallery.push(uploaded);
            }

            const payload = {
                ...serialize(form),
                profile_image_url: coverImageUrl || null,
                image: coverImageUrl || null,
                images: gallery,
                gallery,
                metadata: {
                    ...serialize(form).metadata,
                    images: gallery,
                    gallery,
                    image_url: coverImageUrl || null
                }
            };

            const mutation = mode === 'edit' ? updateMutation : createMutation;
            const data = await mutation.mutateAsync(payload);
            setBaseline(JSON.stringify(form));
            return { ok: true, data };
        } catch (error) {
            const message = error?.message || 'Unable to save business.';
            return { ok: false, message };
        } finally {
            setIsSubmitting(false);
        }
    };

    return { form, setField, errors, errorsLive, isDirty, isSubmitting, submit, setForm };
}
