// src/features/events/eventBannerPresets.js

export const EVENT_BANNER_PRESETS = [
    {
        id: 'community-gathering',
        name: 'Community Gathering',
        category: 'Community',
        url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=1200&q=80'
    },
    {
        id: 'tech-auditorium',
        name: 'Tech Auditorium',
        category: 'Technology',
        url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80'
    },
    {
        id: 'climate-action',
        name: 'Climate Action',
        category: 'Climate',
        url: 'https://images.unsplash.com/photo-1497435334941-8c899ee9e8e9?w=1200&q=80'
    },
    {
        id: 'workshop-collaboration',
        name: 'Workshop & Collaboration',
        category: 'Community',
        url: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=1200&q=80'
    },
    {
        id: 'technology-lab',
        name: 'Technology Lab',
        category: 'Technology',
        url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=1200&q=80'
    },
    {
        id: 'town-hall',
        name: 'Town Hall',
        category: 'Civic',
        url: 'https://images.unsplash.com/photo-1575320181282-9afab399332c?w=1200&q=80'
    },
    {
        id: 'community-garden',
        name: 'Community Garden',
        category: 'Climate',
        url: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=1200&q=80'
    },
    {
        id: 'rally-march',
        name: 'Rally & March',
        category: 'Civic',
        url: 'https://images.unsplash.com/photo-1591189863430-ab87e120f312?w=1200&q=80'
    },
    {
        id: 'arts-culture',
        name: 'Arts & Culture',
        category: 'Arts',
        url: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=1200&q=80'
    },
    {
        id: 'wellness-yoga',
        name: 'Wellness & Yoga',
        category: 'Wellness',
        url: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=1200&q=80'
    }
];

export const EVENT_BANNER_CATEGORIES = [
    'All',
    ...Array.from(new Set(EVENT_BANNER_PRESETS.map((preset) => preset.category)))
];

const PLACEHOLDER_EVENT_BANNERS = new Set([
    'https://r2.dev',
    'https://r2.dev/',
    'https://media.kollective.app',
    'https://media.kollective.app/',
    '/default-banner-bg.jpg',
    '/default-avatar.jpg'
]);

export const isUsableEventBanner = (url) => {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (['null', 'undefined'].includes(trimmed.toLowerCase())) return false;
    return !PLACEHOLDER_EVENT_BANNERS.has(trimmed);
};
