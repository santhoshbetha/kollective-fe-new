// src/components/accounts/roleBadgeUtils.js
export const ROLE_LABELS = {
    scholar: { label: 'Scholar', shortLabel: 'Scholar' },
    journalist: { label: 'Independent Journalist', shortLabel: 'Journalist' },
    organization: { label: 'News Organization', shortLabel: 'News Org' },
    activist: { label: 'Activist', shortLabel: 'Activist' },
    citizen: { label: 'Citizen', shortLabel: 'Citizen' },
    candidate: { label: 'Candidate', shortLabel: 'Candidate' },
};

export function normalizeCivicRole(userOrRole) {
    const raw =
        typeof userOrRole === 'string'
            ? userOrRole
            : userOrRole?.type ||
              userOrRole?.badge_type ||
              userOrRole?.role ||
              userOrRole?.author?.type ||
              'citizen';

    const normalized = String(raw).toLowerCase();

    if (normalized.includes('organization') || normalized.includes('news')) return 'organization';
    if (normalized.includes('scholar') || normalized.includes('academic')) return 'scholar';
    if (normalized.includes('journalist') || normalized.includes('press')) return 'journalist';
    if (normalized.includes('activist')) return 'activist';
    if (normalized.includes('candidate')) return 'candidate';
    return 'citizen';
}

export function civicRoleLabel(userOrRole, { short = false } = {}) {
    const role = normalizeCivicRole(userOrRole);
    const config = ROLE_LABELS[role] || ROLE_LABELS.citizen;
    return short ? config.shortLabel || config.label : config.label;
}
