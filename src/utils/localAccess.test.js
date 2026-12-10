import { describe, it, expect } from 'vitest';
import { deriveLocalAccess } from './localAccess';

describe('deriveLocalAccess', () => {
    it('requires both a state and a street address on the profile', () => {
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

    it('ignores stale store drafts and coordinates (regression: leaked TX access)', () => {
        const access = deriveLocalAccess({
            user: { state: '', street_address: null, latitude: 30.2672 },
            userState: 'TX',
            streetAddress: '123 Market St'
        });

        expect(access.canAccessLocalCommerce).toBe(false);
    });

    it('treats blank values as missing', () => {
        expect(deriveLocalAccess({ user: { state: '  ', street_address: '   ' } }).canAccessLocalCommerce).toBe(false);
        expect(deriveLocalAccess({}).canAccessLocalCommerce).toBe(false);
    });
});
