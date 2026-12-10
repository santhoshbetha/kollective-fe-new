import { describe, it, expect } from 'vitest';
import {
    DEFAULT_MOCK_USER,
    isLegacyInjectedMockLocation
} from './useAuthStore';

describe('legacy mock location cleanup', () => {
    it('flags the old dev-injected CA / 123 Market St identity', () => {
        expect(
            isLegacyInjectedMockLocation({ state: 'CA', street_address: '123 Market St' })
        ).toBe(true);
        expect(
            isLegacyInjectedMockLocation({ state: 'ca', street_address: ' 123 Market St ' })
        ).toBe(true);
    });

    it('does not flag real saved locations or empty profiles', () => {
        expect(isLegacyInjectedMockLocation({ state: 'TX', street_address: '100 Congress Ave' })).toBe(false);
        expect(isLegacyInjectedMockLocation({ state: 'CA', street_address: '' })).toBe(false);
        expect(isLegacyInjectedMockLocation(null)).toBe(false);
    });

    it('no longer seeds location onto the development mock user', () => {
        expect(DEFAULT_MOCK_USER.state).toBeUndefined();
        expect(DEFAULT_MOCK_USER.street_address).toBeUndefined();
    });
});
