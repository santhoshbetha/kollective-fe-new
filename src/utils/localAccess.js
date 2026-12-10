// src/utils/localAccess.js

/**
 * Local commerce (Local Businesses + Classifieds) requires BOTH a state and a
 * street address on the current identity. A state alone or a coordinate alone
 * is not enough to unlock hyper-local directories.
 */
export function deriveLocalAccess({ user, userState, streetAddress } = {}) {
    const address = String(streetAddress || user?.street_address || '').trim();
    const state = String(userState || user?.state || user?.origin_state || '').trim();

    return {
        hasStreetAddress: address.length > 0,
        hasState: state.length > 0,
        canAccessLocalCommerce: address.length > 0 && state.length > 0,
    };
}
