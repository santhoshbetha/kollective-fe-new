// src/utils/scopeTiers.js
import { getItemState } from './geoUtils';
import { normalizeState } from './eventUtils';

const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const lower = (value) => text(value).toLowerCase();
const upper = (value) => text(value).toUpperCase();
const stateCode = (value) => {
    if (!text(value)) return '';
    return normalizeState(text(value))?.code || upper(value);
};

const countryCode = (value) => {
    const token = upper(value);
    if (!token) return 'US';
    if (token === 'UNITED STATES' || token === 'USA') return 'US';
    if (token === 'CANADA') return 'CA';
    if (token === 'UNITED KINGDOM' || token === 'UK') return 'GB';
    if (token === 'INDIA') return 'IN';
    return token;
};

const targetScopeOf = (item) => {
    const raw = upper(item?.target_scope || item?.metadata?.target_scope);
    if (raw === 'COUNTRY' || raw === 'NATIONAL') return 'national';
    if (raw === 'STATE') return 'state';
    if (raw === 'WORLD') return 'world';
    return raw === 'LOCAL' ? 'local' : '';
};

const districtIdsOf = (source) =>
    [
        source?.district_l1_id,
        source?.district_l2_id,
        source?.district_l3_id,
        source?.political_location?.district_l1_id,
        source?.political_location?.district_l2_id,
        source?.political_location?.district_l3_id
    ]
        .filter(Boolean)
        .map(String);

const itemDistrictIds = (item) =>
    [
        item?.origin_district_l1,
        item?.origin_district_l2,
        item?.origin_district_l3,
        item?.location?.district_l1?.id,
        item?.location?.district_l2?.id,
        item?.location?.district_l3?.id,
        item?.location?.district_l1,
        item?.location?.district_l2,
        item?.location?.district_l3
    ]
        .filter(Boolean)
        .map(String);

const itemCity = (item) =>
    lower(item?.city_name || item?.city || item?.location?.city || item?.location?.city_name);

/**
 * Builds the viewer's geography once per feed render.
 * `user` is the authenticated profile; `activeAccount` only fills gaps for
 * organization identities that carry their own resolved geography.
 */
export function buildScopeProfile(user, activeAccount = null) {
    const street = text(
        user?.street_address ||
        user?.street ||
        user?.address ||
        user?.political_location?.street_address ||
        user?.political_location?.street ||
        activeAccount?.street_address
    );
    const state = stateCode(
        user?.state || user?.political_location?.state || activeAccount?.state
    );
    const city = lower(
        user?.city_name || user?.city || user?.political_location?.city_name || activeAccount?.city_name
    );
    const districts = Array.from(
        new Set([...districtIdsOf(user), ...districtIdsOf(activeAccount)])
    );
    const country = countryCode(user?.country || activeAccount?.country || 'US');

    return {
        country,
        state,
        city,
        districts,
        hasStreetAddress: Boolean(street),
        hasLocalGeography: Boolean(street) || districts.length > 0,
        hasState: Boolean(state)
    };
}

export function buildItemScope(item) {
    return {
        country: countryCode(item?.origin_country || item?.country || item?.location?.country || 'US'),
        state: stateCode(
            item?.origin_state ||
            item?.state ||
            (typeof item?.location === 'object' ? item?.location?.state : '') ||
            getItemState(item)
        ),
        city: itemCity(item),
        districts: itemDistrictIds(item),
        targetScope: targetScopeOf(item)
    };
}

const sameCountry = (profile, item) => !profile.country || !item.country || profile.country === item.country;

const sameState = (profile, item) => Boolean(profile.state && item.state && profile.state === item.state);

const isLocalItem = (profile, item) => {
    if (!profile.hasLocalGeography) return false;

    const sameCity =
        profile.hasStreetAddress &&
        Boolean(profile.city) &&
        Boolean(item.city) &&
        profile.city === item.city;

    const sharesDistrict = item.districts.some((id) => profile.districts.includes(id));

    return Boolean(sameCity || sharesDistrict);
};

/**
 * The single tiering contract shared by Discover Events and Organize Actions.
 *
 * ALL      → domestic items only
 * LOCAL    → items in the viewer's city / constituencies (needs geography)
 * STATE    → rest of the viewer's state (needs state; all state if no geography)
 * NATIONAL → other states (when state is set) + national-targeted items,
 *            otherwise every domestic item
 */
export function matchesUnifiedScope(item, scope, profile) {
    if (!item) return false;
    const itemScope = buildItemScope(item);
    if (!sameCountry(profile, itemScope)) return false;

    const local = isLocalItem(profile, itemScope);
    const inState = sameState(profile, itemScope);
    const nationalTarget = itemScope.targetScope === 'national';

    switch (scope) {
        case 'local':
            return local;
        case 'state':
            if (!profile.hasState) return false;
            return profile.hasLocalGeography ? inState && !local : inState;
        case 'national':
            if (!profile.hasState) return true;
            return (inState ? false : true) || nationalTarget;
        case 'all':
        default:
            return true;
    }
}
