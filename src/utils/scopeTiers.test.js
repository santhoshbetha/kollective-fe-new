import { describe, it, expect } from 'vitest';
import { buildScopeProfile, matchesUnifiedScope } from './scopeTiers';

const user = {
    state: 'TX',
    city_name: 'Austin',
    street_address: '100 Congress Ave',
    district_l1_id: 'TX-35',
    country: 'US'
};

const profile = buildScopeProfile(user);

const local = { origin_state: 'TX', city_name: 'Austin', country: 'US' };
const stateOnly = { origin_state: 'Texas', city_name: 'Dallas', country: 'US' };
const otherState = { origin_state: 'CA', city_name: 'San Francisco', country: 'US' };
const nationalTarget = { origin_state: 'TX', city_name: 'Austin', country: 'US', target_scope: 'country' };
const foreign = { origin_state: 'ON', city_name: 'Toronto', country: 'CA' };

describe('unified scope tiering', () => {
    it('ALL shows only domestic items', () => {
        expect(matchesUnifiedScope(local, 'all', profile)).toBe(true);
        expect(matchesUnifiedScope(otherState, 'all', profile)).toBe(true);
        expect(matchesUnifiedScope(foreign, 'all', profile)).toBe(false);
    });

    it('LOCAL matches city or shared constituencies', () => {
        expect(matchesUnifiedScope(local, 'local', profile)).toBe(true);
        expect(
            matchesUnifiedScope({ origin_state: 'TX', origin_district_l1: 'TX-35' }, 'local', profile)
        ).toBe(true);
        expect(matchesUnifiedScope(stateOnly, 'local', profile)).toBe(false);
    });

    it('STATE excludes items already covered by LOCAL', () => {
        expect(matchesUnifiedScope(stateOnly, 'state', profile)).toBe(true);
        expect(matchesUnifiedScope(local, 'state', profile)).toBe(false);
        expect(matchesUnifiedScope(otherState, 'state', profile)).toBe(false);
    });

    it('STATE shows the whole state when no local geography is set', () => {
        const stateProfile = buildScopeProfile({ state: 'TX', country: 'US' });
        expect(matchesUnifiedScope(local, 'state', stateProfile)).toBe(true);
        expect(matchesUnifiedScope(stateOnly, 'state', stateProfile)).toBe(true);
    });

    it('NATIONAL shows other states plus national-targeted items', () => {
        expect(matchesUnifiedScope(otherState, 'national', profile)).toBe(true);
        expect(matchesUnifiedScope(stateOnly, 'national', profile)).toBe(false);
        expect(matchesUnifiedScope(nationalTarget, 'national', profile)).toBe(true);
    });

    it('NATIONAL falls back to the whole country when state is not set', () => {
        const noState = buildScopeProfile({ country: 'US' });
        expect(matchesUnifiedScope(local, 'national', noState)).toBe(true);
        expect(matchesUnifiedScope(otherState, 'national', noState)).toBe(true);
    });

    it('LOCAL and STATE return nothing without the required geography', () => {
        const empty = buildScopeProfile({});
        expect(matchesUnifiedScope(local, 'local', empty)).toBe(false);
        expect(matchesUnifiedScope(local, 'state', empty)).toBe(false);
    });
});
