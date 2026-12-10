import { describe, it, expect } from 'vitest';
import { deriveLocalAccess } from './localAccess';

describe('deriveLocalAccess', () => {
    it('requires both a state and a street address', () => {
        expect(deriveLocalAccess({ user: { state: 'TX', street_address: '100 Congress Ave' } })).toEqual({
            hasStreetAddress: true,
            hasState: true,
            canAccessLocalCommerce: true
        });
    });

    it('denies access with only a state', () => {
        expect(deriveLocalAccess({ user: { state: 'TX' } }).canAccessLocalCommerce).toBe(false);
    });

    it('denies access with only a street address', () => {
        expect(deriveLocalAccess({ user: { street_address: '100 Congress Ave' } }).canAccessLocalCommerce).toBe(false);
    });

    it('reads store fallbacks and treats blank values as missing', () => {
        expect(deriveLocalAccess({ userState: 'tx', streetAddress: '  12 Main St ' }).canAccessLocalCommerce).toBe(true);
        expect(deriveLocalAccess({ user: { state: 'TX', street_address: '   ' } }).canAccessLocalCommerce).toBe(false);
        expect(deriveLocalAccess({}).canAccessLocalCommerce).toBe(false);
    });
});
