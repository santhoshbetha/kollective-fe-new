const PLACEHOLDER_PROFILE_VALUES = new Set([
    '[Cropped Upload Image]',
    '[New Cropped Upload Image]',
    'NO_IMAGE_UPLOADED'
]);

/**
 * Sanitizes editable profile copy before it is sent to the backend.
 * Rejects placeholders, inline base64 payloads, and raw WKT geometry strings.
 */
export function cleanProfileText(value) {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (PLACEHOLDER_PROFILE_VALUES.has(trimmed)) return '';
    if (/^data:/i.test(trimmed)) return '';
    if (/^(POINT|LINESTRING|POLYGON|MULTIPOINT|MULTILINESTRING|MULTIPOLYGON|GEOMETRYCOLLECTION)\s*\(/i.test(trimmed)) {
        return '';
    }
    return trimmed;
}
