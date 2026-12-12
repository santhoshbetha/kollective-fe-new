import { describe, it, expect } from 'vitest';
import { splitRichTextTokens } from './mentionUtils';

describe('splitRichTextTokens', () => {
    it('captures a comma-terminated display-name mention', () => {
        const tokens = splitRichTextTokens('@Julian Thorne, you are right');
        expect(tokens[0]).toEqual({ type: 'mention', value: '@Julian Thorne' });
        expect(tokens.map((token) => token.value).join('')).toBe('@Julian Thorne, you are right');
    });

    it('does not swallow an ordinary capitalized word after a username mention', () => {
        const tokens = splitRichTextTokens('@j_thorne From 1932 to 1935');
        expect(tokens[0]).toEqual({ type: 'mention', value: '@j_thorne' });
        expect(tokens.map((token) => token.value).join('')).toBe('@j_thorne From 1932 to 1935');
    });

    it('keeps single-handle mentions intact', () => {
        expect(splitRichTextTokens('@alice hello')[0]).toEqual({
            type: 'mention',
            value: '@alice'
        });
    });

    it('supports hyphenated display names terminated by punctuation', () => {
        expect(splitRichTextTokens('@Julian Thorne-Smith, thanks')[0]).toEqual({
            type: 'mention',
            value: '@Julian Thorne-Smith'
        });
    });

    it('supports a display name at the end of the text', () => {
        expect(splitRichTextTokens('Thanks @Julian Thorne')[1]).toEqual({
            type: 'mention',
            value: '@Julian Thorne'
        });
    });

    it('still recognizes hashtags', () => {
        expect(splitRichTextTokens('#Housing matters')[0]).toEqual({
            type: 'hashtag',
            value: '#Housing'
        });
    });
});
