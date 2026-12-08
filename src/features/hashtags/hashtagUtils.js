// src/features/hashtags/hashtagUtils.js
// Shared hashtag parsing helpers used by PostCard, PostContent, and the
// dedicated hashtag feed. Keeping this in one place guarantees the body text
// and the bottom pill row always agree about which tags were rendered.

const HASHTAG_SOURCE = '#[\\p{L}\\p{N}_]+';

export const HASHTAG_GLOBAL_REGEX = new RegExp(HASHTAG_SOURCE, 'gu');
const HASHTAG_TEST_REGEX = new RegExp(HASHTAG_SOURCE, 'u');
const TRAILING_CLUSTER_REGEX = new RegExp(
    `(?:\\s*${HASHTAG_SOURCE})+[\\s,.;:!?]*$`,
    'u'
);

/**
 * Canonical tag form: no leading '#', trimmed, lowercase.
 */
export function normalizeHashtag(value) {
    return String(value ?? '')
        .trim()
        .replace(/^#+/, '')
        .toLowerCase();
}

/**
 * Internal SPA route for a hashtag timeline.
 */
export function hashtagPath(value) {
    return `/hashtag/${encodeURIComponent(normalizeHashtag(value))}`;
}

/**
 * Extracts unique hashtags from free text, preserving the author's casing.
 * Returns `[{ tag: 'cityplanning', display: '#CityPlanning' }]`.
 */
export function extractHashtags(text) {
    if (!text) return [];

    const found = new Map();

    for (const match of String(text).matchAll(HASHTAG_GLOBAL_REGEX)) {
        const display = match[0];
        const tag = normalizeHashtag(display);
        if (!tag || found.has(tag)) continue;
        found.set(tag, { tag, display });
    }

    return [...found.values()];
}

/**
 * Removes hashtag-only lines and a trailing hashtag cluster from the end of a
 * post body, returning the cleaned text plus the tags that were removed.
 */
export function stripTrailingHashtagClusters(text) {
    if (!text) return { text: '', trailingTags: [] };

    const lines = String(text).split('\n');
    const removedTags = [];
    let cutIndex = lines.length;

    for (let i = lines.length - 1; i >= 0; i -= 1) {
        const line = lines[i];
        if (line.trim() === '') continue;

        const tags = extractHashtags(line);
        const leftover = line
            .replace(HASHTAG_GLOBAL_REGEX, '')
            .replace(/[\s,.;:!?•·|/&+\-–—]+/gu, '');

        // A line that contains nothing but hashtags belongs in the pill row.
        if (tags.length > 0 && leftover === '') {
            removedTags.unshift(...tags);
            cutIndex = i;
            continue;
        }

        break;
    }

    let working =
        cutIndex < lines.length ? lines.slice(0, cutIndex).join('\n') : lines.join('\n');

    // Also handle a trailing inline cluster on the final prose line, e.g.
    // "Great town hall tonight #CityPlanning #GreenGrid".
    const match = working.match(TRAILING_CLUSTER_REGEX);
    let trailingTags = removedTags;

    if (match) {
        const cluster = match[0];
        const clusterTags = extractHashtags(cluster);

        if (clusterTags.length > 0 && HASHTAG_TEST_REGEX.test(cluster)) {
            trailingTags = [...clusterTags, ...removedTags];
            working = working.slice(0, working.length - cluster.length);
        }
    }

    const seen = new Set();
    const unique = [];

    for (const entry of trailingTags) {
        if (!entry?.tag || seen.has(entry.tag)) continue;
        seen.add(entry.tag);
        unique.push(entry);
    }

    return { text: working.replace(/\s+$/u, ''), trailingTags: unique };
}

/**
 * Splits a post into its renderable body text and the hashtag pills that
 * should appear underneath. Hashtags woven mid-sentence stay inline and are
 * deliberately excluded from the pill row so they never render twice.
 */
export function splitPostHashtags(rawText, backendTags = []) {
    const source = String(rawText || '');
    const { text, trailingTags } = stripTrailingHashtagClusters(source);
    const casing = new Map(extractHashtags(source).map((entry) => [entry.tag, entry.display]));

    const merged = new Map();
    const register = (candidate) => {
        if (!candidate?.tag) return;
        if (!merged.has(candidate.tag)) merged.set(candidate.tag, candidate);
    };

    extractHashtags(source).forEach(register);

    (Array.isArray(backendTags) ? backendTags : []).forEach((entry) => {
        const value = typeof entry === 'object' ? entry?.name || entry?.tag || '' : entry;
        const tag = normalizeHashtag(value);
        if (!tag) return;
        register({ tag, display: casing.get(tag) || `#${tag}` });
    });

    trailingTags.forEach(register);

    const inlineTags = new Set(extractHashtags(text).map((entry) => entry.tag));

    const pillTags = [...merged.values()]
        .filter((entry) => !inlineTags.has(entry.tag))
        .map((entry) => ({
            tag: entry.tag,
            display: String(entry.display || '').startsWith('#')
                ? entry.display
                : `#${entry.display}`,
        }));

    return { text, inlineTags, pillTags };
}
