// src/utils/localAccess.js

/**
 * Local commerce (Local Businesses + Classifieds) requires BOTH a state and a
 * street address saved on the authenticated profile.
 *
 * Only the profile is trusted here. Persisted UI/store drafts (and coordinates)
 * must never unlock these directories: a stale localStorage value from a
 * previous session previously leaked access to users whose profile had no
 * state/address.
 */
export function deriveLocalAccess({ user } = {}) {
    const hasStreetAddress = String(user?.street_address || '').trim().length > 0;
    const hasState = String(user?.state || '').trim().length > 0;

    return {
        hasStreetAddress,
        hasState,
        canAccessLocalCommerce: hasStreetAddress && hasState,
    };
}
