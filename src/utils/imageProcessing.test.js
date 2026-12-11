import { describe, it, expect } from 'vitest';
import { validateImageFile, IMAGE_MAX_BYTES } from './imageProcessing';

const makeFile = (type, size) =>
    new File([new Uint8Array(Math.max(0, size))], 'image', { type });

describe('image validation', () => {
    it('accepts JPEG, PNG, and WebP under 5 MB', () => {
        expect(validateImageFile(makeFile('image/jpeg', 1024))).toBeNull();
        expect(validateImageFile(makeFile('image/png', 1024))).toBeNull();
        expect(validateImageFile(makeFile('image/webp', 1024))).toBeNull();
    });

    it('rejects unsupported types', () => {
        expect(validateImageFile(makeFile('image/gif', 1024))).toMatch(/JPEG, PNG, and WebP/i);
    });

    it('rejects files larger than 5 MB', () => {
        const oversized = { type: 'image/jpeg', size: IMAGE_MAX_BYTES + 1 };
        expect(validateImageFile(oversized)).toBe('Image exceeds 5 MB limit. Please choose a smaller file.');
    });
});
