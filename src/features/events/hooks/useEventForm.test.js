import { describe, it, expect } from 'vitest';
import { DEFAULT_EVENT_FORM, validateEventForm } from './useEventForm';

const validEvent = {
    ...DEFAULT_EVENT_FORM,
    title: 'Neighborhood meetup',
    description: 'A meetup.',
    location: 'Community hall',
    startDate: '2026-12-24',
    startTime: '18:00'
};

describe('useEventForm validation', () => {
    it('accepts a standard category without a custom label', () => {
        expect(validateEventForm({ ...validEvent, category: 'music' })).toEqual({});
    });

    it('requires a custom label when Other is selected', () => {
        const errors = validateEventForm({ ...validEvent, category: 'other', customCategory: '' });
        expect(errors.customCategory).toMatch(/required/i);
    });

    it('accepts Other with a custom label', () => {
        const errors = validateEventForm({
            ...validEvent,
            category: 'other',
            customCategory: 'Swap Meet'
        });
        expect(errors).toEqual({});
    });

    it('rejects a custom label longer than 40 characters', () => {
        const errors = validateEventForm({
            ...validEvent,
            category: 'other',
            customCategory: 'x'.repeat(41)
        });
        expect(errors.customCategory).toMatch(/40/);
    });
});
