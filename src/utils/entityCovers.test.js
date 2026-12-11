import { describe, it, expect } from 'vitest';
import {
    businessCoverKey,
    getBusinessCoverFallback,
    getProposalCoverFallback,
    proposalCoverKey
} from './entityCovers';

describe('entity cover fallbacks', () => {
    it('maps business categories and legacy labels to themed covers', () => {
        expect(businessCoverKey('Food & Beverage')).toBe('food_beverage');
        expect(businessCoverKey('food_beverage')).toBe('food_beverage');
        expect(businessCoverKey('Health & Wellness')).toBe('healthcare');
        expect(businessCoverKey('unknown-category')).toBe('other');
        expect(getBusinessCoverFallback('Technology').Icon).toBeTruthy();
    });

    it('maps proposal categories to themed covers', () => {
        expect(proposalCoverKey('Agriculture')).toBe('agriculture');
        expect(proposalCoverKey('Housing')).toBe('housing');
        expect(proposalCoverKey('something else')).toBe('other');
        expect(getProposalCoverFallback('Energy').Icon).toBeTruthy();
    });
});
