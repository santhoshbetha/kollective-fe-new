import { describe, it, expect } from 'vitest';
import {
    actionIssueKey,
    eventCategoryKey,
    issueKeyFromValue,
    resolveActionIssueCategory,
    resolveEventCategory
} from './categoryUtils';

describe('category canonicalization', () => {
    it('maps legacy issue labels and slugs to the same key', () => {
        expect(issueKeyFromValue('Infrastructure & Transit')).toBe('infrastructure_transit');
        expect(issueKeyFromValue('infrastructure_transit')).toBe('infrastructure_transit');
        expect(issueKeyFromValue('Local Economy & Co-Ops')).toBe('local_economy_co_ops');
        expect(issueKeyFromValue('Environment & Water')).toBe('environment_water');
    });

    it('filters legacy action labels through the canonical key', () => {
        expect(actionIssueKey({ issue_category: 'Housing' })).toBe('housing');
        expect(actionIssueKey({ metadata: { issue_category: 'civic_transparency' } })).toBe('civic_transparency');
    });

    it('puts uncategorized legacy actions in the Other bucket', () => {
        expect(actionIssueKey({ metadata: {} })).toBe('other');
        expect(actionIssueKey(null)).toBe('other');
        expect(resolveActionIssueCategory({ metadata: {} })).toBe('Other');
    });

    it('renders the custom issue label only when Other is selected', () => {
        expect(
            resolveActionIssueCategory({
                issue_category: 'other',
                custom_issue_category: 'Public Library Funding'
            })
        ).toBe('Public Library Funding');

        expect(resolveActionIssueCategory({ issue_category: 'Housing' })).toBe('Housing');
        expect(resolveActionIssueCategory({ issue_category: 'other' })).toBe('Other');
    });

    it('maps event labels/slugs and resolves custom event categories', () => {
        expect(eventCategoryKey({ category: 'Business & professional' })).toBe('business_professional');
        expect(eventCategoryKey({ category: 'food_drink' })).toBe('food_drink');
        expect(eventCategoryKey({ category: 'Other' })).toBe('other');

        expect(
            resolveEventCategory({ category: 'other', metadata: { custom_category: 'Swap Meet' } })
        ).toBe('Swap Meet');
        expect(resolveEventCategory({ category: 'Music' })).toBe('Music');
    });
});
