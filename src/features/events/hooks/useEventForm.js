// src/features/events/hooks/useEventForm.js
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCreateEvent, useUpdateEvent } from '../useEventsFeature';
import { uploadProfileImageToR2 } from '../../../utils/uploadMedia';
import { isUsableEventBanner } from '../eventBannerPresets';
import { eventKeyFromValue } from '../../../utils/categoryUtils';

export const EVENT_FORMAT_OPTIONS = [
    { id: 'in_person', label: 'In-Person' },
    { id: 'online', label: 'Online' },
    { id: 'hybrid', label: 'Hybrid' }
];

export const EVENT_FORMAT_LABELS = {
    in_person: 'In-Person',
    online: 'Online',
    hybrid: 'Hybrid'
};

export const EVENT_PARTICIPATION_FORMATS = {
    in_person: 'in_person',
    online: 'online_virtual',
    hybrid: 'hybrid'
};

export const DEFAULT_EVENT_FORM = {
    title: '',
    description: '',
    format: 'in_person',
    category: 'technology',
    customCategory: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    location: '',
    maxCapacity: '',
    scope: 'local',
    targetState: '',
    targetDistrict: '',
    hostId: 'personal'
};

const normalizeFormat = (value) => {
    const token = String(value || '').toLowerCase().replace(/[\s-]+/g, '_');
    if (token === 'online' || token === 'online_virtual' || token === 'virtual') return 'online';
    if (token === 'hybrid') return 'hybrid';
    return 'in_person';
};

const normalizeScope = (value) => {
    const token = String(value || '').toLowerCase();
    if (token === 'country' || token === 'national') return 'national';
    if (token === 'state') return 'state';
    return 'local';
};

const normalizeCapacity = (value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string' && value.trim().toLowerCase() === 'unlimited') return '';
    return String(value);
};

const datePart = (date) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const timePart = (date) => {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
};

export const getScheduleValidationError = ({ startDate, startTime, endDate, endTime }) => {
    if (!startDate || !startTime) return '';

    const start = new Date(`${startDate}T${startTime}`);
    if (Number.isNaN(start.getTime())) return 'Start date and time are invalid.';

    if (endDate) {
        const startDay = new Date(`${startDate}T00:00`);
        const endDay = new Date(`${endDate}T00:00`);
        if (endDay < startDay) return 'End date cannot be before the start date.';
    }

    if (endTime) {
        const finalEndDate = endDate || startDate;
        const end = new Date(`${finalEndDate}T${endTime}`);
        if (Number.isNaN(end.getTime()) || end <= start) {
            return 'End date/time must be after the start date/time.';
        }
    }

    return '';
};

export const validateEventForm = (form) => {
    const errors = {};

    if (!form.title.trim()) errors.title = 'Event title is required.';
    if (!form.description.trim()) errors.description = 'Event description is required.';
    if (!form.startDate) errors.startDate = 'Start date is required.';
    if (!form.startTime) errors.startTime = 'Start time is required.';
    if (!form.location.trim()) errors.location = 'Event location is required.';

    if (eventKeyFromValue(form.category) === 'other') {
        const custom = String(form.customCategory || '').trim();
        if (!custom) {
            errors.customCategory = 'Custom event category is required.';
        } else if (custom.length > 40) {
            errors.customCategory = 'Custom event category must be 40 characters or fewer.';
        }
    }

    const scheduleError = getScheduleValidationError(form);
    if (scheduleError) errors.schedule = scheduleError;

    return errors;
};

const hydrateEventForm = (event) => {
    if (!event) {
        return { form: { ...DEFAULT_EVENT_FORM }, bannerUrl: '' };
    }

    const bannerUrl =
        (isUsableEventBanner(event.image) && event.image) ||
        (isUsableEventBanner(event.banner_url) && event.banner_url) ||
        (isUsableEventBanner(event.cover_image_url) && event.cover_image_url) ||
        '';

    const start = event.start_time ? new Date(event.start_time) : null;
    const end = event.end_time ? new Date(event.end_time) : null;
    const meta = event.metadata || {};

    return {
        bannerUrl,
        form: {
            ...DEFAULT_EVENT_FORM,
            title: event.title || '',
            description: event.description || '',
            format: normalizeFormat(event.participation_format || event.format),
            category:
                eventKeyFromValue(event.category || meta.category) ||
                DEFAULT_EVENT_FORM.category,
            customCategory: event.custom_category || meta.custom_category || '',
            startDate: start && !Number.isNaN(start.getTime()) ? datePart(start) : '',
            startTime: start && !Number.isNaN(start.getTime()) ? timePart(start) : '',
            endDate: end && !Number.isNaN(end.getTime()) ? datePart(end) : '',
            endTime: end && !Number.isNaN(end.getTime()) ? timePart(end) : '',
            location:
                event.location_name ||
                event.street ||
                (typeof event.location === 'string' ? event.location : event.location?.name || event.location?.address) ||
                '',
            maxCapacity: normalizeCapacity(
                event.maxCapacity ?? event.max_capacity ?? event.capacity ?? event.max_participants
            ),
            scope: normalizeScope(event.target_scope || event.scope),
            targetState: meta.target_state || '',
            targetDistrict: meta.target_district || '',
            hostId: event.organization_id || event.organization?.id || 'personal'
        }
    };
};

const makeSnapshot = (form, { bannerFile, bannerPreset, bannerRemoved, initialBannerUrl }) => {
    const bannerState = bannerFile
        ? `file:${bannerFile.name}:${bannerFile.size}:${bannerFile.lastModified}`
        : bannerPreset
            ? `preset:${bannerPreset}`
            : bannerRemoved
                ? 'removed'
                : initialBannerUrl
                    ? `initial:${initialBannerUrl}`
                    : '';

    return JSON.stringify({ ...form, banner: bannerState });
};

const serializeEventPayload = ({ form, mode, initialEventData, bannerUrl, campaignId }) => {
    const formatLabel = EVENT_FORMAT_LABELS[form.format] || 'In-Person';
    const start = new Date(`${form.startDate}T${form.startTime}`);
    const finalEndDate = form.endDate || form.startDate;
    const end = form.endTime ? new Date(`${finalEndDate}T${form.endTime}`) : null;

    const formattedDate = start.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });

    const displayDate = `${start.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
    })} • ${form.startTime} ${form.endTime ? `- ${form.endTime}` : ''}`.trim();

    const capacityValue =
        form.maxCapacity && form.maxCapacity !== 'Unlimited'
            ? Number.parseInt(form.maxCapacity, 10)
            : null;

    const scope = normalizeScope(form.scope);
    const targetScope = scope === 'national' ? 'country' : scope;
    const categoryKey = eventKeyFromValue(form.category) || 'other';
    const customCategory =
        categoryKey === 'other' ? String(form.customCategory || '').trim() : '';
    const targetState =
        scope === 'state'
            ? String(form.targetState || initialEventData?.origin_state || '').trim()
            : '';
    const targetDistrict =
        scope === 'local' ? '' : String(form.targetDistrict || '').trim();

    const metadata = {
        ...(initialEventData?.metadata && typeof initialEventData.metadata === 'object'
            ? initialEventData.metadata
            : {}),
        ...(campaignId ? { campaign_id: campaignId } : {}),
        custom_category: customCategory || null,
        target_state: targetState || null,
        target_district: targetDistrict || null
    };

    return {
        ...(mode === 'edit' && initialEventData?.id ? { id: initialEventData.id } : {}),
        title: form.title.trim(),
        description: form.description.trim(),
        format: formatLabel,
        participation_format: EVENT_PARTICIPATION_FORMATS[form.format] || 'in_person',
        category: categoryKey,
        target_scope: targetScope,
        organization_id: form.hostId === 'personal' ? null : form.hostId,
        origin_state: initialEventData?.origin_state,
        origin_country: initialEventData?.origin_country,
        origin_district_l1: initialEventData?.origin_district_l1,
        origin_district_l2: initialEventData?.origin_district_l2,
        origin_district_l3: initialEventData?.origin_district_l3,
        join_mode: initialEventData?.join_mode,
        start_time: start.toISOString(),
        end_time: end ? end.toISOString() : null,
        date: formattedDate,
        displayDate,
        time: `${form.startTime} ${form.endTime ? `- ${form.endTime}` : ''}`.trim(),
        location: form.location.trim(),
        location_name: form.location.trim(),
        street: form.location.trim(),
        capacity: Number.isNaN(capacityValue) ? null : capacityValue,
        max_participants: Number.isNaN(capacityValue) ? null : capacityValue,
        image: bannerUrl,
        banner_url: bannerUrl,
        cover_image_url: bannerUrl,
        image_url: bannerUrl,
        metadata
    };
};

export function useEventForm({
    mode = 'create',
    initialEventData = null,
    eventId = null,
    campaignId = '',
    prefill = {}
} = {}) {
    const createMutation = useCreateEvent();
    const updateMutation = useUpdateEvent(eventId || initialEventData?.id);

    const initialForm = useMemo(() => {
        if (mode === 'edit') return { ...DEFAULT_EVENT_FORM };

        return {
            ...DEFAULT_EVENT_FORM,
            ...prefill,
            scope: normalizeScope(prefill.scope || DEFAULT_EVENT_FORM.scope)
        };
    }, [mode, prefill]);

    const [form, setForm] = useState(initialForm);
    const [bannerFile, setBannerFileState] = useState(null);
    const [bannerPreset, setBannerPresetState] = useState('');
    const [bannerRemoved, setBannerRemoved] = useState(false);
    const [initialBannerUrl, setInitialBannerUrl] = useState('');
    const [bannerFilePreview, setBannerFilePreview] = useState('');
    const [baseline, setBaseline] = useState(() =>
        makeSnapshot(initialForm, {
            bannerFile: null,
            bannerPreset: '',
            bannerRemoved: false,
            initialBannerUrl: ''
        })
    );
    const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState(null);

    // Hydrate edit forms once the event payload arrives.
    useEffect(() => {
        if (mode !== 'edit' || !initialEventData?.id) return;

        /* eslint-disable react-hooks/set-state-in-effect */
        const hydrated = hydrateEventForm(initialEventData);
        setForm(hydrated.form);
        setInitialBannerUrl(hydrated.bannerUrl);
        setBannerFileState(null);
        setBannerPresetState('');
        setBannerRemoved(false);
        setHasAttemptedSubmit(false);
        setSubmitError(null);
        setBaseline(
            makeSnapshot(hydrated.form, {
                bannerFile: null,
                bannerPreset: '',
                bannerRemoved: false,
                initialBannerUrl: hydrated.bannerUrl
            })
        );
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, initialEventData?.id]);

    // Create an immediate local object URL whenever a new file is chosen.
    useEffect(() => {
        if (!bannerFile) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setBannerFilePreview('');
            return undefined;
        }

        const objectUrl = URL.createObjectURL(bannerFile);
        setBannerFilePreview(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [bannerFile]);

    const fieldSetters = useMemo(() => {
        const setters = {};
        Object.keys(DEFAULT_EVENT_FORM).forEach((field) => {
            const setterName = `set${field.charAt(0).toUpperCase()}${field.slice(1)}`;
            setters[setterName] = (value) => {
                setForm((previous) => ({
                    ...previous,
                    [field]: typeof value === 'function' ? value(previous[field]) : value
                }));
            };
        });
        return setters;
    }, []);

    const setBannerFile = useCallback((file) => {
        setBannerFileState(file || null);
        setBannerPresetState('');
        setBannerRemoved(false);
    }, []);

    const setBannerPreset = useCallback((url) => {
        setBannerPresetState(url || '');
        setBannerFileState(null);
        setBannerRemoved(false);
    }, []);

    const removeBanner = useCallback(() => {
        if (!bannerFile && !bannerPreset && !initialBannerUrl) return;
        setBannerFileState(null);
        setBannerPresetState('');
        setBannerRemoved(Boolean(initialBannerUrl));
    }, [bannerFile, bannerPreset, initialBannerUrl]);

    const bannerPreviewUrl =
        bannerFilePreview || bannerPreset || (!bannerRemoved ? initialBannerUrl : '');

    const currentSnapshot = useMemo(
        () =>
            makeSnapshot(form, {
                bannerFile,
                bannerPreset,
                bannerRemoved,
                initialBannerUrl
            }),
        [form, bannerFile, bannerPreset, bannerRemoved, initialBannerUrl]
    );

    const isDirty = currentSnapshot !== baseline;
    const errors = useMemo(() => validateEventForm(form), [form]);
    const isValid = Object.keys(errors).length === 0;

    const resolveBannerUrl = async () => {
        if (bannerFile) {
            const uploaded = await uploadProfileImageToR2(bannerFile, 'event');
            if (typeof uploaded !== 'string' || uploaded.startsWith('blob:')) {
                throw new Error('Failed to upload event cover image. Please try again.');
            }
            return uploaded;
        }
        if (bannerPreset) return bannerPreset;
        if (bannerRemoved) return null;
        return initialBannerUrl || null;
    };

    const submit = async () => {
        setHasAttemptedSubmit(true);

        const validation = validateEventForm(form);
        if (Object.keys(validation).length > 0) {
            return { ok: false, errors: validation };
        }

        setIsSubmitting(true);
        setSubmitError(null);

        try {
            const bannerUrl = await resolveBannerUrl();
            const payload = serializeEventPayload({
                form,
                mode,
                initialEventData,
                bannerUrl,
                campaignId
            });

            const mutation = mode === 'edit' ? updateMutation : createMutation;
            const data = await mutation.mutateAsync(payload);

            setBaseline(currentSnapshot);

            return { ok: true, data };
        } catch (error) {
            const message =
                error?.message ||
                (mode === 'edit'
                    ? 'Error occurred while updating event.'
                    : 'Error occurred while creating event.');
            setSubmitError(message);
            return { ok: false, error, message };
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        ...form,
        ...fieldSetters,
        formatType: EVENT_FORMAT_LABELS[form.format] || 'In-Person',
        formatLabel: EVENT_FORMAT_LABELS[form.format] || 'In-Person',
        setFormatType: (label) => {
            const matched = EVENT_FORMAT_OPTIONS.find((option) => option.label === label);
            fieldSetters.setFormat(matched?.id || normalizeFormat(label));
        },
        capacity: form.maxCapacity,
        setCapacity: fieldSetters.setMaxCapacity,
        eventFormatOptions: EVENT_FORMAT_OPTIONS,
        bannerFile,
        bannerPreset,
        bannerPreviewUrl,
        setBannerFile,
        setBannerPreset,
        removeBanner,
        isDirty,
        errors,
        isValid,
        hasAttemptedSubmit,
        isSubmitting,
        submitError,
        submit
    };
}
