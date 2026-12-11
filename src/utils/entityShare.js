// src/utils/entityShare.js

export async function copyEntityLink(url) {
    try {
        await navigator.clipboard.writeText(url);
        return true;
    } catch {
        try {
            const input = document.createElement('textarea');
            input.value = url;
            input.style.position = 'fixed';
            input.style.opacity = '0';
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            return true;
        } catch {
            return false;
        }
    }
}

/**
 * Reusable share flow for business/proposal cards and detail headers.
 * Uses native Web Share when available, otherwise copies the canonical link.
 * Returns { shared, copied } so callers can show a toast.
 */
export async function shareEntity({ title, text, url, preferNative = true }) {
    const canonicalUrl = url || (typeof window !== 'undefined' ? window.location.href : '');

    if (
        preferNative &&
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
    ) {
        try {
            await navigator.share({ title, text, url: canonicalUrl });
            return { shared: true, copied: false };
        } catch (error) {
            if (error?.name === 'AbortError') return { shared: false, copied: false };
        }
    }

    const copied = await copyEntityLink(canonicalUrl);
    return { shared: false, copied };
}
