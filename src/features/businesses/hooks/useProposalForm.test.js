import { describe, it, expect } from 'vitest';
import { DEFAULT_PROPOSAL_FORM, validateProposalForm } from './useProposalForm';

const validProposal = {
    ...DEFAULT_PROPOSAL_FORM,
    title: 'Austin Solar Microgrid',
    description: 'Community-owned solar storage.',
    targetLocation: 'East Austin',
    endorsementThreshold: '25'
};

describe('useProposalForm validation', () => {
    it('accepts a complete proposal', () => {
        expect(validateProposalForm(validProposal)).toEqual({});
    });

    it('requires a custom label for Other', () => {
        const errors = validateProposalForm({
            ...validProposal,
            category: 'Other',
            customCategory: ''
        });
        expect(errors.customCategory).toMatch(/required/i);
    });

    it('requires a positive endorsement threshold', () => {
        const errors = validateProposalForm({
            ...validProposal,
            endorsementThreshold: '0'
        });
        expect(errors.endorsementThreshold).toMatch(/at least 1/i);
    });
});
