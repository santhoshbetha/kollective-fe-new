// src/utils/categoryUtils.js

const normalize = (value) =>
    String(value || '')
        .toLowerCase()
        .replace(/&amp;/g, ' and ')
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

export const slugifyCategory = normalize;

// ─── Organize Actions: issue categories ─────────────────────────────────────

export const ISSUE_CATEGORY_OPTIONS = [
    { key: 'infrastructure_transit', label: 'Infrastructure & Transit' },
    { key: 'education', label: 'Education' },
    { key: 'healthcare', label: 'Healthcare' },
    { key: 'environment_water', label: 'Environment & Water' },
    { key: 'housing', label: 'Housing' },
    { key: 'local_economy_co_ops', label: 'Local Economy & Co-Ops' },
    { key: 'civic_transparency', label: 'Civic Transparency' },
    { key: 'other', label: 'Other' }
];

export const ISSUE_CATEGORIES = ISSUE_CATEGORY_OPTIONS.map((option) => option.label);

const ISSUE_KEY_ALIASES = {
    infrastructure_and_transit: 'infrastructure_transit',
    infrastructure_transit: 'infrastructure_transit',
    environment_and_water: 'environment_water',
    local_economy_and_co_ops: 'local_economy_co_ops',
    local_economy_coops: 'local_economy_co_ops',
    local_economy_co_ops_: 'local_economy_co_ops',
    civic_transparency: 'civic_transparency',
    other: 'other',
    custom: 'other'
};

export function issueKeyFromValue(value) {
    const token = normalize(value);
    if (!token) return null;
    if (ISSUE_KEY_ALIASES[token]) return ISSUE_KEY_ALIASES[token];
    const match = ISSUE_CATEGORY_OPTIONS.find(
        (option) => option.key === token || normalize(option.label) === token
    );
    return match ? match.key : null;
}

export function issueLabelFromKey(key) {
    const match = ISSUE_CATEGORY_OPTIONS.find((option) => option.key === key);
    return match ? match.label : null;
}

export function actionIssueKey(action) {
    const meta = action?.metadata || {};
    const raw = action?.issue_category || action?.issueCategory || meta.issue_category;
    const key = issueKeyFromValue(raw);
    // Legacy actions created before issue categories existed must still belong
    // to exactly one filter bucket. Unknown/blank values fall into "Other".
    return key || 'other';
}

export function resolveActionIssueCategory(action) {
    const meta = action?.metadata || {};
    const custom = String(
        action?.custom_issue_category || meta.custom_issue_category || ''
    ).trim();

    if (actionIssueKey(action) === 'other') {
        return custom || 'Other';
    }
    const raw = action?.issue_category || action?.issueCategory || meta.issue_category;
    return issueLabelFromKey(issueKeyFromValue(raw)) || (raw ? String(raw) : '');
}

// ─── Regular Events: event categories ───────────────────────────────────────

export const EVENT_CATEGORY_OPTIONS = [
    { key: 'music', label: 'Music' },
    { key: 'business_professional', label: 'Business & professional' },
    { key: 'food_drink', label: 'Food & drink' },
    { key: 'community_culture', label: 'Community & culture' },
    { key: 'performing_visual_arts', label: 'Performing & visual arts' },
    { key: 'film_media_entertainment', label: 'Film, media, & entertainment' },
    { key: 'fitness_wellness', label: 'Fitness & Wellness' },
    { key: 'technology', label: 'Technology' },
    { key: 'travel_outdoor', label: 'Travel & outdoor' },
    { key: 'charity_causes', label: 'Charity & causes' },
    { key: 'religion_spirituality', label: 'Religion & spirituality' },
    { key: 'family_education', label: 'Family & education' },
    { key: 'seasonal_holiday', label: 'Seasonal & holiday' },
    { key: 'other', label: 'Other' }
];

export const EVENT_CATEGORY_LABELS = EVENT_CATEGORY_OPTIONS.map((option) => option.label);

export const EVENT_CATEGORY_FILTERS = [
    { key: 'all', label: 'All' },
    ...EVENT_CATEGORY_OPTIONS
];

const EVENT_KEY_ALIASES = {
    business_and_professional: 'business_professional',
    food_and_drink: 'food_drink',
    community_and_culture: 'community_culture',
    performing_and_visual_arts: 'performing_visual_arts',
    film_media_and_entertainment: 'film_media_entertainment',
    fitness_and_wellness: 'fitness_wellness',
    travel_and_outdoor: 'travel_outdoor',
    charity_and_causes: 'charity_causes',
    religion_and_spirituality: 'religion_spirituality',
    family_and_education: 'family_education',
    seasonal_and_holiday: 'seasonal_holiday',
    other: 'other',
    custom: 'other'
};

export function eventKeyFromValue(value) {
    const token = normalize(value);
    if (!token) return null;
    if (EVENT_KEY_ALIASES[token]) return EVENT_KEY_ALIASES[token];
    const match = EVENT_CATEGORY_OPTIONS.find(
        (option) => option.key === token || normalize(option.label) === token
    );
    return match ? match.key : null;
}

export function eventLabelFromKey(key) {
    const match = EVENT_CATEGORY_OPTIONS.find((option) => option.key === key);
    return match ? match.label : null;
}

export function eventCategoryKey(event) {
    return eventKeyFromValue(event?.category || event?.metadata?.category);
}

export function resolveEventCategory(event) {
    const custom = String(
        event?.custom_category ||
        event?.customCategory ||
        event?.metadata?.custom_category ||
        ''
    ).trim();

    if (eventCategoryKey(event) === 'other') {
        return custom || 'Other';
    }

    return eventLabelFromKey(eventCategoryKey(event)) || (event?.category ? String(event.category) : '');
}
