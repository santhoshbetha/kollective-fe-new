// src/utils/jurisdictionUtils.js
// Country-aware local jurisdiction helpers for US / India multi-constituency users.

export const JURISDICTION_LABELS = {
    US: {
        federal: 'Congressional District',
        stateUpper: 'State Senate District',
        stateLower: 'State House / Assembly District',
    },
    IN: {
        federal: 'MP Constituency',
        stateUpper: null,
        stateLower: 'MLA Constituency',
    },
    CA: {
        federal: 'Federal Riding',
        stateUpper: null,
        stateLower: 'Provincial Riding',
    },
    GB: {
        federal: 'Westminster Constituency',
        stateUpper: null,
        stateLower: null,
    },
};

function clean(value) {
    if (value === null || value === undefined) return '';
    return String(value).trim();
}

export function resolveUserCountry(user, fallbackCountry = 'US') {
    const raw = user?.country || user?.political_location?.country || fallbackCountry || 'US';
    return String(raw).toUpperCase();
}

export function getLocalJurisdictions(user, store = {}) {
    const country = resolveUserCountry(user, store?.politicalCountry);
    const labels = JURISDICTION_LABELS[country] || {
        federal: 'Federal Constituency',
        stateUpper: 'Upper House District',
        stateLower: 'Lower House District',
    };

    const federal = clean(
        user?.district_l1_id || user?.district_l1?.name || store?.districtFederal
    );
    const stateUpper = clean(
        user?.district_l2_id || user?.district_l2?.name || store?.districtStateUpper
    );
    const stateLower = clean(
        user?.district_l3_id || user?.district_l3?.name || store?.districtStateLower
    );
    const city = clean(user?.city_name || user?.city || store?.userCity);
    const state = clean(user?.state || store?.userState);

    const items = [];

    if (federal) items.push({ key: 'federal', label: labels.federal, value: federal });
    if (labels.stateUpper && stateUpper) {
        items.push({ key: 'stateUpper', label: labels.stateUpper, value: stateUpper });
    }
    if (labels.stateLower && stateLower) {
        items.push({ key: 'stateLower', label: labels.stateLower, value: stateLower });
    }

    if (city) {
        items.push({
            key: 'city',
            label: 'City',
            value: state ? `${city}, ${state}` : city,
        });
    }

    return { country, items };
}

export function formatJurisdictionLabel(user, store = {}) {
    const { items } = getLocalJurisdictions(user, store);
    if (items.length === 0) return '';

    const city = items.find((item) => item.key === 'city');
    if (city) return city.value;

    return items.map((item) => item.value).join(' · ');
}

export function getPeopleLocalFilterLabel(user, store = {}) {
    const { items } = getLocalJurisdictions(user, store);
    const districtCount = items.filter((item) => item.key !== 'city').length;
    if (districtCount <= 1) return 'Local Constituencies';
    return `Local Constituencies (${districtCount})`;
}
