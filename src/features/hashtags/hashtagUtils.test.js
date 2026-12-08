// src/features/hashtags/hashtagUtils.test.js
import { describe, it, expect } from 'vitest';
import {
    extractHashtags,
    hashtagPath,
    normalizeHashtag,
    splitPostHashtags,
    stripTrailingHashtagClusters,
} from './hashtagUtils';

describe('hashtag utilities', () => {
    it('normalizes leading # and casing', () => {
        expect(normalizeHashtag('#CityPlanning')).toBe('cityplanning');
        expect(normalizeHashtag('  GreenGrid ')).toBe('greengrid');
        expect(hashtagPath('#CityPlanning')).toBe('/hashtag/cityplanning');
    });

    it('extracts unique tags while preserving author casing', () => {
        expect(extractHashtags('hi #CityPlanning and #cityplanning plus #GreenGrid')).toEqual([
            { tag: 'cityplanning', display: '#CityPlanning' },
            { tag: 'greengrid', display: '#GreenGrid' },
        ]);
    });

    it('strips a trailing inline hashtag cluster into pills', () => {
        const result = stripTrailingHashtagClusters(
            'Great town hall tonight #CityPlanning #GreenGrid'
        );

        expect(result.text).toBe('Great town hall tonight');
        expect(result.trailingTags.map((t) => t.tag)).toEqual(['cityplanning', 'greengrid']);
    });

    it('strips trailing hashtag-only lines', () => {
        const result = stripTrailingHashtagClusters(
            'Meeting notes are attached.\n\n#CityPlanning #GreenGrid\n'
        );

        expect(result.text).toBe('Meeting notes are attached.');
        expect(result.trailingTags.map((t) => t.tag)).toEqual(['cityplanning', 'greengrid']);
    });

    it('never puts an inline mid-sentence tag into the pill row', () => {
        const split = splitPostHashtags(
            'We discussed #CityPlanning at council and voted yes.',
            ['cityplanning']
        );

        expect(split.text).toBe('We discussed #CityPlanning at council and voted yes.');
        expect(split.inlineTags.has('cityplanning')).toBe(true);
        expect(split.pillTags).toEqual([]);
    });

    it('moves trailing tags to pills and deduplicates against backend tags', () => {
        const split = splitPostHashtags('Budget passed #CityPlanning #GreenGrid', [
            { name: 'cityplanning' },
            'greengrid',
        ]);

        expect(split.text).toBe('Budget passed');
        expect(split.pillTags.map((tag) => tag.tag)).toEqual(['cityplanning', 'greengrid']);
        expect(split.pillTags.map((tag) => tag.display)).toEqual([
            '#CityPlanning',
            '#GreenGrid',
        ]);
    });

    it('keeps the body intact when there are no trailing hashtags', () => {
        const split = splitPostHashtags('A normal post with no tags.', ['legacy']);

        expect(split.text).toBe('A normal post with no tags.');
        // Backend-only tags still get a pill so they remain discoverable.
        expect(split.pillTags.map((tag) => tag.tag)).toEqual(['legacy']);
        expect(split.pillTags[0].display).toBe('#legacy');
    });
});
