// src/components/ScrollManager.jsx
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const ROUTE_SCROLL_STORAGE_KEY = 'kollective_route_scroll_positions';
const MAX_STORED_ROUTES = 80;

function readStore() {
    if (typeof window === 'undefined') return {};
    try {
        const raw = window.sessionStorage.getItem(ROUTE_SCROLL_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function writeStore(store) {
    if (typeof window === 'undefined') return;
    try {
        const entries = Object.entries(store)
            .sort((a, b) => (b[1]?.t || 0) - (a[1]?.t || 0))
            .slice(0, MAX_STORED_ROUTES);
        window.sessionStorage.setItem(ROUTE_SCROLL_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
        // sessionStorage can be unavailable in private mode; restoration simply no-ops.
    }
}

function saveScrollPosition(key, path, scrollY) {
    if (!key && !path) return;
    if (typeof scrollY !== 'number' || Number.isNaN(scrollY)) return;

    const store = readStore();
    const entry = { y: Math.max(0, Math.round(scrollY)), t: Date.now() };

    if (key) store[`key:${key}`] = entry;
    if (path) store[`path:${path}`] = entry;

    writeStore(store);
}

function getSavedScrollPosition(key, path) {
    const store = readStore();

    if (key) {
        const byKey = store[`key:${key}`];
        if (byKey && typeof byKey.y === 'number') return byKey.y;
    }

    if (path) {
        const byPath = store[`path:${path}`];
        if (byPath && typeof byPath.y === 'number') return byPath.y;
    }

    return null;
}

/**
 * Restores a POP scroll offset once the feed DOM is tall enough to accept it.
 * Retries on animation frames for at most ~500ms, then clamps to the final
 * document height so the page never hangs in a scroll loop.
 */
function restoreScrollPosition(targetY) {
    if (typeof window === 'undefined') return;

    const target = Math.max(0, Math.round(targetY));
    const startedAt = Date.now();
    let frames = 0;

    const attempt = () => {
        const maxScrollable = Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight
        );

        if (maxScrollable >= target || target === 0) {
            window.scrollTo({ top: target, behavior: 'instant' });
            if (Math.abs(window.scrollY - target) <= 2 || target === 0) return;
        }

        frames += 1;

        if (Date.now() - startedAt > 500 || frames > 40) {
            window.scrollTo({ top: target, behavior: 'instant' });
            return;
        }

        window.requestAnimationFrame(attempt);
    };

    window.requestAnimationFrame(attempt);
}

export function ScrollManager() {
    const location = useLocation();
    const navigationType = useNavigationType();

    const path = `${location.pathname}${location.search || ''}`;
    const locationRef = useRef({ key: location.key, path });

    useEffect(() => {
        locationRef.current = { key: location.key, path };
    }, [location.key, path]);

    // Continuously persist the current route's offset while the user scrolls.
    useEffect(() => {
        let frame = null;

        const handleScroll = () => {
            if (frame !== null) return;

            frame = window.requestAnimationFrame(() => {
                frame = null;
                saveScrollPosition(
                    locationRef.current.key,
                    locationRef.current.path,
                    window.scrollY
                );
            });
        };

        window.addEventListener('scroll', handleScroll, { passive: true });

        return () => {
            window.removeEventListener('scroll', handleScroll);
            if (frame !== null) window.cancelAnimationFrame(frame);
        };
    }, []);

    useLayoutEffect(() => {
        if (typeof window === 'undefined') return;

        if (navigationType === 'POP') {
            const saved = getSavedScrollPosition(location.key, path);

            if (saved !== null) {
                restoreScrollPosition(saved);
                return;
            }

            window.scrollTo({ top: 0, behavior: 'instant' });
            return;
        }

        if (navigationType === 'PUSH') {
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
        // REPLACE (e.g. filter query updates) preserves the current scroll position.
    }, [navigationType, location.key, path]);

    return null;
}

export default ScrollManager;
