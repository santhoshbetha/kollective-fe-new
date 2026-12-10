// src/features/organize/hooks/useActionForm.js
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCreateAction, useUpdateAction } from '../useOrganizeFeature';
import { actionScheduleDateParts } from '../actionSchedule';
import { issueKeyFromValue } from '../../../utils/categoryUtils';

export const DEFAULT_ACTION_FORM = {
    type: 'Protest',
    title: '',
    description: '',
    issueCategory: 'civic_transparency',
    customIssueCategory: '',
    demand: '',
    scope: 'local',
    targetState: '',
    targetDistrict: '',
    targetOfficial: '',
    supporterGoal: '100',
    civicDiscussion: true,
    hostId: 'personal',
    format: 'In-Person',
    venue: '',
    address: '',
    meetingLink: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: ''
};

const normalizeFormat = (value) => {
    const token = String(value || '').toLowerCase();
    if (token.includes('online') || token.includes('virtual')) return 'Online';
    return 'In-Person';
};

const normalizeScope = (value) => {
    const token = String(value || '').toLowerCase();
    if (token === 'country' || token === 'national') return 'national';
    if (token === 'state') return 'state';
    return 'local';
};

const normalizeType = (action) => {
    if (action?.type) return action.type;
    const category = String(action?.category || '').toLowerCase();
    if (category === 'protest') return 'Protest';
    if (category === 'town_hall') return 'Town Hall';
    if (category === 'rally') return 'Rally';
    if (category === 'meeting') return 'Meeting';
    return 'Protest';
};

export const hydrateActionForm = (action) => {
    if (!action) return { ...DEFAULT_ACTION_FORM };

    const meta = action.metadata || {};

    return {
        ...DEFAULT_ACTION_FORM,
        type: normalizeType(action),
        title: action.title || '',
        description: action.description || '',
        issueCategory:
            issueKeyFromValue(
                action.issue_category || action.issueCategory || meta.issue_category
            ) || DEFAULT_ACTION_FORM.issueCategory,
        customIssueCategory:
            action.custom_issue_category || meta.custom_issue_category || '',
        demand: action.demand || meta.demand || '',
        scope: normalizeScope(action.target_scope || action.scope || meta.scope),
        targetState: action.target_state || meta.target_state || '',
        targetDistrict: action.target_district || meta.target_district || '',
        targetOfficial: action.target_official || meta.target_official || '',
        supporterGoal: String(action.supporter_goal || action.supporterGoal || meta.supporter_goal || 100),
        civicDiscussion: action.civic_discussion ?? meta.civic_discussion ?? true,
        hostId: action.organization_id || action.organization?.id || 'personal',
        format: normalizeFormat(action.participation_format || action.format),
        venue: action.venue || action.location_name || '',
        address: action.address || action.street || '',
        meetingLink: action.meetingLink || action.location_url || '',
        ...actionScheduleDateParts(action)
    };
};

export const validateActionStepOne = (form) => {
    const errors = {};
    if (!form.title.trim()) errors.title = 'Action title is required';
    if (!form.description.trim()) errors.description = 'Core objective is required';

    if (issueKeyFromValue(form.issueCategory) === 'other') {
        const custom = String(form.customIssueCategory || '').trim();
        if (!custom) {
            errors.customIssueCategory = 'Custom issue category is required';
        } else if (custom.length > 40) {
            errors.customIssueCategory = 'Custom issue category must be 40 characters or fewer';
        }
    }

    return errors;
};

export const validateActionStepTwo = (form) => {
    const errors = {};

    if (form.format === 'In-Person') {
        if (!form.venue.trim()) errors.venue = 'Venue name is required';
        if (!form.address.trim()) errors.address = 'Full address is required';
    } else if (!form.meetingLink.trim()) {
        errors.meetingLink = 'Meeting link is required';
    }

    if (!form.startDate) errors.startDate = 'Start date is required';
    if (!form.startTime) errors.startTime = 'Start time is required';
    if (!form.endDate) errors.endDate = 'End date is required';
    if (!form.endTime) errors.endTime = 'End time is required';

    if (form.startDate && form.startTime && form.endDate && form.endTime) {
        const start = new Date(`${form.startDate}T${form.startTime}`);
        const end = new Date(`${form.endDate}T${form.endTime}`);

        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
            errors.schedule = 'Please choose a valid start and end date/time.';
        } else if (end <= start) {
            errors.schedule = 'End date/time must be after the start date/time.';
        }
    }

    return errors;
};

const serializeActionPayload = ({ form, mode, initialActionData, creatorGeo }) => {
    const start = new Date(`${form.startDate}T${form.startTime}`);
    const end = new Date(`${form.endDate}T${form.endTime}`);
    const category = form.type.toLowerCase().replace(/\s+/g, '_');
    const participationFormat = form.format === 'In-Person' ? 'in_person' : 'online_virtual';

    const formattedTime = `${start.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
    })} • ${start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} – ${end.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    })}`;

    const actionLocation =
        form.format === 'In-Person'
            ? `${form.venue}, ${form.address || ''}`.trim().replace(/,\s*$/, '')
            : 'Virtual Meeting Space';

    const demand = (form.demand || form.description).trim();
    const supporterGoal = parseInt(form.supporterGoal, 10) || 100;
    const issueKey = issueKeyFromValue(form.issueCategory) || 'other';
    const customIssueCategory =
        issueKey === 'other' ? String(form.customIssueCategory || '').trim() : '';
    const targetState =
        form.scope === 'state' ? String(form.targetState || creatorGeo.state || '').trim() : '';
    const targetDistrict =
        form.scope === 'local' ? '' : String(form.targetDistrict || '').trim();

    return {
        ...(mode === 'edit' && initialActionData?.id ? { id: initialActionData.id } : {}),
        type: form.type,
        category,
        title: form.title.trim(),
        name: form.title.trim(),
        description: form.description.trim(),
        demand,
        issue_category: issueKey,
        custom_issue_category: customIssueCategory || null,
        supporter_goal: supporterGoal,
        target_official: form.targetOfficial.trim(),
        civic_discussion: form.civicDiscussion,
        organization_id: form.hostId !== 'personal' ? form.hostId : undefined,
        metadata: {
            ...(initialActionData?.metadata && typeof initialActionData.metadata === 'object'
                ? initialActionData.metadata
                : {}),
            issue_category: issueKey,
            custom_issue_category: customIssueCategory || null,
            target_state: targetState || null,
            target_district: targetDistrict || null,
            supporter_goal: supporterGoal,
            demand,
            target_official: form.targetOfficial.trim(),
            civic_discussion: form.civicDiscussion,
            scope: form.scope
        },
        format: form.format,
        participation_format: participationFormat,
        venue: form.venue.trim(),
        location_name: form.venue.trim(),
        address: form.address.trim(),
        street: form.address.trim() || form.venue.trim(),
        location: actionLocation,
        meetingLink: form.meetingLink.trim(),
        location_url: form.meetingLink.trim(),
        date: form.startDate,
        time: formattedTime,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        scope: form.scope,
        target_scope: form.scope === 'national' ? 'country' : form.scope,
        latitude: initialActionData?.latitude ?? creatorGeo.latitude,
        longitude: initialActionData?.longitude ?? creatorGeo.longitude,
        origin_state: initialActionData?.origin_state ?? creatorGeo.state,
        origin_country: initialActionData?.origin_country ?? creatorGeo.country,
        city_name: initialActionData?.city_name ?? creatorGeo.city,
        join_mode: initialActionData?.join_mode
    };
};

export function useActionForm({
    mode = 'create',
    initialActionData = null,
    actionId = null,
    defaultHostId = 'personal',
    creatorGeo = {}
}) {
    const createMutation = useCreateAction();
    const updateMutation = useUpdateAction(actionId || initialActionData?.id);

    const createDefaults = useMemo(
        () => ({ ...DEFAULT_ACTION_FORM, hostId: defaultHostId }),
        [defaultHostId]
    );

    const [form, setForm] = useState(createDefaults);
    const [step, setStep] = useState(1);
    const [errors, setErrors] = useState({});
    const [baseline, setBaseline] = useState(() => JSON.stringify(createDefaults));
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (mode !== 'edit' || !initialActionData?.id) return;

        /* eslint-disable react-hooks/set-state-in-effect */
        const hydrated = hydrateActionForm(initialActionData);
        setForm(hydrated);
        setBaseline(JSON.stringify(hydrated));
        setErrors({});
        setStep(1);
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, initialActionData?.id]);

    const updateField = useCallback((field, value) => {
        setForm((previous) => {
            const nextValue = typeof value === 'function' ? value(previous[field]) : value;
            const next = { ...previous, [field]: nextValue };

            if (field === 'startDate' && nextValue && (!previous.endDate || previous.endDate === previous.startDate)) {
                next.endDate = nextValue;
            }

            return next;
        });

        setErrors((previous) => {
            if (!previous[field] && !previous.schedule) return previous;
            const next = { ...previous };
            delete next[field];
            delete next.schedule;
            return next;
        });
    }, []);

    const isDirty = JSON.stringify(form) !== baseline;

    const goNext = () => {
        const stepErrors = validateActionStepOne(form);
        if (Object.keys(stepErrors).length > 0) {
            setErrors((previous) => ({ ...previous, ...stepErrors }));
            return false;
        }
        setStep(2);
        return true;
    };

    const goPrev = () => setStep(1);

    const submit = async () => {
        const stepOneErrors = validateActionStepOne(form);
        const stepTwoErrors = validateActionStepTwo(form);
        const allErrors = { ...stepOneErrors, ...stepTwoErrors };

        if (Object.keys(allErrors).length > 0) {
            setErrors((previous) => ({ ...previous, ...allErrors }));
            return { ok: false, errors: allErrors };
        }

        setIsSubmitting(true);
        setErrors((previous) => {
            const next = { ...previous };
            delete next.server;
            return next;
        });

        try {
            const payload = serializeActionPayload({ form, mode, initialActionData, creatorGeo });
            const mutation = mode === 'edit' ? updateMutation : createMutation;
            const data = await mutation.mutateAsync(payload);

            setBaseline(JSON.stringify(form));
            return { ok: true, data };
        } catch (error) {
            const message = error?.message || 'Failed to save action.';
            setErrors((previous) => ({ ...previous, server: message }));
            return { ok: false, error, message };
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        mode,
        form,
        setForm,
        step,
        errors,
        isDirty,
        isSubmitting,
        updateField,
        goNext,
        goPrev,
        submit,
        resetDirty: () => setBaseline(JSON.stringify(form))
    };
}
