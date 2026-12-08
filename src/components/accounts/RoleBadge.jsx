// src/components/accounts/RoleBadge.jsx
import {
    BadgeCheck,
    Feather,
    GraduationCap,
    MapPin,
    Megaphone,
    Newspaper,
    UserRound,
} from 'lucide-react';
import { normalizeCivicRole } from './roleBadgeUtils';
import { formatJurisdictionLabel } from '../../utils/jurisdictionUtils';
import { cn } from '@/lib/utils';

/**
 * Unified civic role badge used across feed posts, replies, profile headers,
 * people cards, search results, and organization rosters.
 */
const ROLE_CONFIG = {
    scholar: {
        label: 'Scholar',
        Icon: GraduationCap,
        className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    },
    journalist: {
        label: 'Independent Journalist',
        shortLabel: 'Journalist',
        Icon: Feather,
        className: 'border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300',
    },
    organization: {
        label: 'News Organization',
        shortLabel: 'News Org',
        Icon: Newspaper,
        className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    activist: {
        label: 'Activist',
        Icon: Megaphone,
        className: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    },
    citizen: {
        label: 'Citizen',
        Icon: UserRound,
        className: 'border-primary-container/25 bg-primary-container/10 text-primary-container',
    },
    candidate: {
        label: 'Candidate',
        Icon: BadgeCheck,
        className: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    },
};

const SIZE_CLASSES = {
    xs: 'px-1.5 py-0.5 text-[9px] gap-1 rounded-md',
    sm: 'px-2 py-0.5 text-[10px] gap-1 rounded-md',
    md: 'px-2.5 py-1 text-[11px] gap-1.5 rounded-lg',
};

export function RoleBadge({
    user,
    role,
    size = 'sm',
    showConstituency = false,
    showSubtitle = false,
    className = '',
}) {
    const subject = user || role;
    const normalized = normalizeCivicRole(subject);
    const config = ROLE_CONFIG[normalized] || ROLE_CONFIG.citizen;
    const Icon = config.Icon;

    const constituency =
        formatJurisdictionLabel(user || {}) ||
        user?.author?.city_name ||
        user?.author?.state ||
        null;

    const subtitle =
        user?.professional_credentials ||
        user?.verified_title ||
        (normalized === 'scholar' ? user?.institution : null) ||
        null;

    const label = size === 'xs' && config.shortLabel ? config.shortLabel : config.label;

    return (
        <span
            className={cn(
                'inline-flex items-center border font-black uppercase tracking-wider align-middle select-none shrink-0 max-w-full',
                SIZE_CLASSES[size] || SIZE_CLASSES.sm,
                config.className,
                className
            )}
            title={subtitle ? `${config.label} · ${subtitle}` : config.label}
            aria-label={config.label}
        >
            <Icon className="shrink-0" style={{ width: '1em', height: '1em' }} aria-hidden="true" />
            <span className="truncate">{label}</span>

            {showConstituency && constituency && (
                <>
                    <span className="opacity-40" aria-hidden="true">·</span>
                    <MapPin className="shrink-0 opacity-70" style={{ width: '1em', height: '1em' }} aria-hidden="true" />
                    <span className="truncate normal-case font-bold tracking-normal">{constituency}</span>
                </>
            )}

            {showSubtitle && subtitle && !showConstituency && (
                <>
                    <span className="opacity-40" aria-hidden="true">·</span>
                    <span className="truncate normal-case font-bold tracking-normal opacity-80">{subtitle}</span>
                </>
            )}
        </span>
    );
}

export default RoleBadge;
