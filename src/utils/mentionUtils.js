// src/utils/mentionUtils.js

const RICH_TOKEN_PATTERN =
    /(#[a-zA-Z0-9_\u00C0-\u00FF]+|@[A-Za-z0-9_]+(?:\s+[A-Z][A-Za-z0-9_'-]+)+(?=\s*(?:[,:;!?.]|$))|@[A-Za-z0-9_]+)/g;

/**
 * Splits post/comment text into mention, hashtag, and plain segments.
 * A display-name mention ("@Julian Thorne,") is only treated as a unit when it
 * is terminated by punctuation or end-of-line. This prevents the next ordinary
 * capitalized sentence word from being swallowed ("@j_thorne From 1932...").
 */
export function splitRichTextTokens(text) {
    if (!text) return [];
    return String(text)
        .split(RICH_TOKEN_PATTERN)
        .filter((segment) => segment !== '')
        .map((segment) => {
            if (segment.startsWith('#')) return { type: 'hashtag', value: segment };
            if (segment.startsWith('@')) return { type: 'mention', value: segment };
            return { type: 'text', value: segment };
        });
}
