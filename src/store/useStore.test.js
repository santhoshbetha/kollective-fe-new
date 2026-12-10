import { describe, it, expect } from 'vitest';
import { stripPersistedLocationState } from './useStore';

describe('stripPersistedLocationState', () => {
    it('removes location identity from old persisted store payloads', () => {
        const result = stripPersistedLocationState({
            theme: 'dark',
            appLanguage: 'en-US',
            userState: 'TX',
            stateUpdatedAt: '2026-01-01T00:00:00Z',
            streetAddress: '123 Market St',
            userCity: 'San Francisco',
            districtFederal: 'TX-1',
            districtStateLower: 'TX-HD-1',
            districtStateUpper: 'TX-SD-1'
        });

        expect(result).toEqual({ theme: 'dark', appLanguage: 'en-US' });
    });

    it('handles missing or malformed payloads', () => {
        expect(stripPersistedLocationState(null)).toEqual({});
        expect(stripPersistedLocationState(undefined)).toEqual({});
    });
});
