// src/utils/mentionUtils.js

const RICH_TOKEN_PATTERN =
    /(#[a-zA-Z0-9_\u00C0-\u00FF]+|@[A-Za-z0-9_]+(?:\s+[A-Z][A-Za-z0-9_'-]+)*)/g;

/**
 * Splits post/comment text into mention, hashtag, and plain segments.
 * Mentions may include a display name with spaces ("@Julian Thorne"), so the
 * full rendered name is highlighted instead of only the first word.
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
