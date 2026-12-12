import { describe, it, expect } from 'vitest';
import { splitRichTextTokens } from './mentionUtils';

describe('splitRichTextTokens', () => {
    it('captures a display-name mention including the family name', () => {
        const tokens = splitRichTextTokens('@Julian Thorne yes, i agree');
        expect(tokens[0]).toEqual({ type: 'mention', value: '@Julian Thorne' });
        expect(tokens.map((token) => token.value).join('')).toBe('@Julian Thorne yes, i agree');
    });

    it('keeps single-handle mentions intact', () => {
        expect(splitRichTextTokens('@alice hello')[0]).toEqual({
            type: 'mention',
            value: '@alice'
        });
    });

    it('supports hyphenated display names', () => {
        expect(splitRichTextTokens('@Julian Thorne-Smith thanks')[0]).toEqual({
            type: 'mention',
            value: '@Julian Thorne-Smith'
        });
    });

    it('still recognizes hashtags', () => {
        expect(splitRichTextTokens('#Housing matters')[0]).toEqual({
            type: 'hashtag',
            value: '#Housing'
        });
    });
});
