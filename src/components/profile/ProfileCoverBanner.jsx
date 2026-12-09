// src/components/profile/ProfileCoverBanner.jsx
import { useState } from 'react';
import { Camera } from 'lucide-react';
import { cn } from '../../lib/utils';

const INVALID_BANNER_VALUES = new Set([
    '',
    'null',
    'undefined',
    '[cropped upload image]'
]);

/**
 * Normalizes a persisted cover URL and rejects known placeholder sentinels so
 * the browser never attempts to render a broken <img>.
 */
function normalizeBannerUrl(value) {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (INVALID_BANNER_VALUES.has(trimmed.toLowerCase())) return '';
    return trimmed;
}

function CoverTexture() {
    return (
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute inset-0 opacity-[0.18] dark:opacity-20 [background-image:linear-gradient(to_right,rgba(204,3,59,0.35)_1px,transparent_1px),linear-gradient(to_bottom,rgba(204,3,59,0.35)_1px,transparent_1px)] [background-size:32px_32px]" />
            <div className="absolute -top-16 right-10 h-48 w-48 rounded-full bg-[#CC033B]/10 blur-3xl" />
            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#CC033B]/40 to-transparent" />
        </div>
    );
}

function BannerImage({ src }) {
    const [bannerError, setBannerError] = useState(false);

    if (bannerError) return null;

    return (
        <img
            src={src}
            alt=""
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover"
        />
    );
}

/**
 * Rebel-tinted profile cover banner.
 *
 * The image is only mounted when a valid URL exists. `BannerImage` is keyed by
 * the normalized URL, so changing the banner remounts it and resets its error
 * state automatically. No `alt` text can leak from a broken image.
 */
export function ProfileCoverBanner({
    bannerUrl,
    isOwnProfile = false,
    onEditCover,
    className = ''
}) {
    const cleanUrl = normalizeBannerUrl(bannerUrl);

    return (
        <div
            className={cn(
                'h-36 sm:h-44 w-full relative overflow-hidden bg-gradient-to-r from-[#CC033B]/20 via-muted/60 to-amber-500/10 dark:from-[#CC033B]/25 dark:via-[#17171D] dark:to-[#1E1E26] border-b border-border',
                className
            )}
        >
            <CoverTexture />
            {cleanUrl ? <BannerImage key={cleanUrl} src={cleanUrl} /> : null}

            {isOwnProfile && (
                <button
                    type="button"
                    onClick={onEditCover}
                    className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/35 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-md transition-colors hover:bg-black/55"
                >
                    <Camera className="w-3.5 h-3.5" />
                    Edit Cover
                </button>
            )}
        </div>
    );
}
