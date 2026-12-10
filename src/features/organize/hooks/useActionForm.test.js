import { describe, it, expect } from 'vitest';
import {
    hydrateActionForm,
    validateActionStepOne,
    validateActionStepTwo,
    DEFAULT_ACTION_FORM
} from './useActionForm';

describe('useActionForm helpers', () => {
    it('hydrates an existing action into the shared form shape', () => {
        const hydrated = hydrateActionForm({
            id: 'action-1',
            title: 'Emergency Housing Protest',
            description: 'Demand housing justice.',
            type: 'Protest',
            issue_category: 'Housing',
            demand: 'Fund tenant protections.',
            target_scope: 'state',
            supporter_goal: 250,
            civic_discussion: true,
            organization_id: null,
            participation_format: 'in_person',
            location_name: 'City Hall',
            street: '100 Main St',
            start_time: '2026-12-24T18:00:00Z',
            end_time: '2026-12-24T20:00:00Z',
            metadata: {
                issue_category: 'Housing',
                supporter_goal: 250,
                demand: 'Fund tenant protections.',
                civic_discussion: true
            }
        });

        expect(hydrated.title).toBe('Emergency Housing Protest');
        expect(hydrated.issueCategory).toBe('housing');
        expect(hydrated.scope).toBe('state');
        expect(hydrated.supporterGoal).toBe('250');
        expect(hydrated.format).toBe('In-Person');
        expect(hydrated.venue).toBe('City Hall');
        expect(hydrated.address).toBe('100 Main St');
        expect(hydrated.startDate).toBeTruthy();
        expect(hydrated.endDate).toBeTruthy();
    });

    it('validates required step-one fields', () => {
        const errors = validateActionStepOne({ ...DEFAULT_ACTION_FORM });
        expect(errors.title).toBeTruthy();
        expect(errors.description).toBeTruthy();
    });

    it('requires a custom label when the Other issue category is selected', () => {
        const errors = validateActionStepOne({
            ...DEFAULT_ACTION_FORM,
            title: 'Library campaign',
            description: 'Fund libraries.',
            issueCategory: 'other',
            customIssueCategory: ''
        });

        expect(errors.customIssueCategory).toMatch(/required/i);
    });

    it('accepts a valid custom Other category', () => {
        const errors = validateActionStepOne({
            ...DEFAULT_ACTION_FORM,
            title: 'Library campaign',
            description: 'Fund libraries.',
            issueCategory: 'other',
            customIssueCategory: 'Library Funding'
        });

        expect(errors).toEqual({});
    });

    it('rejects an end date/time that is not after the start', () => {
        const errors = validateActionStepTwo({
            ...DEFAULT_ACTION_FORM,
            format: 'In-Person',
            venue: 'City Hall',
            address: '100 Main St',
            startDate: '2026-12-24',
            startTime: '18:00',
            endDate: '2026-12-24',
            endTime: '17:00'
        });

        expect(errors.schedule).toMatch(/after the start/i);
    });

    it('accepts a valid step two schedule', () => {
        const errors = validateActionStepTwo({
            ...DEFAULT_ACTION_FORM,
            format: 'In-Person',
            venue: 'City Hall',
            address: '100 Main St',
            startDate: '2026-12-24',
            startTime: '18:00',
            endDate: '2026-12-24',
            endTime: '20:00'
        });

        expect(errors).toEqual({});
    });
});
