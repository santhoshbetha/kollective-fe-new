/* eslint-disable react-refresh/only-export-components */
// src/utils/entityCovers.jsx
import { Building2, Leaf, Cpu, Store, Hammer, HeartPulse, GraduationCap,
    Wifi, Tractor, Sun, Landmark, Users, Sparkles, FileText } from 'lucide-react';

const BUSINESS_COVERS = {
    food_beverage: { from: '#7c2d12', via: '#c2410c', to: '#431407', accent: '#fdba74', Icon: Store },
    technology: { from: '#0f172a', via: '#1e3a8a', to: '#020617', accent: '#60a5fa', Icon: Cpu },
    retail: { from: '#4c1d95', via: '#7e22ce', to: '#2e1065', accent: '#d8b4fe', Icon: Store },
    services: { from: '#134e4a', via: '#0f766e', to: '#042f2e', accent: '#5eead4', Icon: Hammer },
    manufacturing: { from: '#334155', via: '#475569', to: '#0f172a', accent: '#cbd5e1', Icon: Hammer },
    construction: { from: '#78350f', via: '#b45309', to: '#451a03', accent: '#fcd34d', Icon: Building2 },
    healthcare: { from: '#831843', via: '#be123c', to: '#4c0519', accent: '#fda4af', Icon: HeartPulse },
    education: { from: '#1e3a8a', via: '#2563eb', to: '#172554', accent: '#93c5fd', Icon: GraduationCap },
    online: { from: '#312e81', via: '#4338ca', to: '#1e1b4b', accent: '#a5b4fc', Icon: Wifi },
    agriculture: { from: '#14532d', via: '#15803d', to: '#052e16', accent: '#86efac', Icon: Tractor },
    sustainable_energy: { from: '#064e3b', via: '#0d9488', to: '#022c22', accent: '#5eead4', Icon: Sun },
    infrastructure: { from: '#1f2937', via: '#374151', to: '#111827', accent: '#9ca3af', Icon: Landmark },
    cooperative: { from: '#3b0764', via: '#6b21a8', to: '#1e1b4b', accent: '#e9d5ff', Icon: Users },
    other: { from: '#1e293b', via: '#475569', to: '#0f172a', accent: '#cbd5e1', Icon: Sparkles }
};

const PROPOSAL_COVERS = {
    housing: { from: '#7f1d1d', via: '#b91c1c', to: '#450a0a', accent: '#fca5a5', Icon: Building2 },
    infrastructure: { from: '#1e3a8a', via: '#2563eb', to: '#172554', accent: '#93c5fd', Icon: Landmark },
    agriculture: { from: '#14532d', via: '#15803d', to: '#052e16', accent: '#86efac', Icon: Leaf },
    energy: { from: '#713f12', via: '#ca8a04', to: '#422006', accent: '#fde68a', Icon: Sun },
    technology: { from: '#312e81', via: '#4f46e5', to: '#1e1b4b', accent: '#a5b4fc', Icon: Cpu },
    education: { from: '#164e63', via: '#0891b2', to: '#083344', accent: '#a5f3fc', Icon: GraduationCap },
    healthcare: { from: '#831843', via: '#be123c', to: '#4c0519', accent: '#fda4af', Icon: HeartPulse },
    other: { from: '#1e293b', via: '#475569', to: '#0f172a', accent: '#cbd5e1', Icon: FileText }
};

const normalize = (value) => String(value || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

const BUSINESS_ALIASES = {
    food_and_beverage: 'food_beverage',
    health_and_wellness: 'healthcare',
    fitness_and_wellness: 'healthcare',
    sustainable_and_energy: 'sustainable_energy'
};

export function businessCoverKey(category) {
    const token = normalize(category);
    const key = BUSINESS_ALIASES[token] || token;
    return BUSINESS_COVERS[key] ? key : 'other';
}

export function proposalCoverKey(category) {
    const token = normalize(category);
    return PROPOSAL_COVERS[token] ? token : 'other';
}

export function getBusinessCoverFallback(category) {
    return BUSINESS_COVERS[businessCoverKey(category)];
}

export function getProposalCoverFallback(category) {
    return PROPOSAL_COVERS[proposalCoverKey(category)];
}

export function hasEntityCover(...values) {
    return values.some((value) => typeof value === 'string' && value.trim() !== '' && value !== '/default-avatar.jpg');
}

export function EntityCoverFallback({ category, title = '', kind = 'business', className = '' }) {
    const config = kind === 'proposal' ? getProposalCoverFallback(category) : getBusinessCoverFallback(category);
    const Icon = config.Icon;

    return (
        <div
            data-testid={`${kind}-cover-fallback`}
            className={`relative w-full h-full overflow-hidden select-none ${className}`}
            style={{ background: `linear-gradient(135deg, ${config.from} 0%, ${config.via} 52%, ${config.to} 100%)` }}
        >
            <svg className="absolute inset-0 h-full w-full opacity-40" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <circle cx="520" cy="40" r="150" fill={config.accent} fillOpacity="0.14" />
                <circle cx="90" cy="280" r="170" fill={config.accent} fillOpacity="0.1" />
                <polygon points="300,30 430,300 170,300" fill="none" stroke={config.accent} strokeOpacity="0.25" strokeWidth="2" />
                <polygon points="370,60 500,260 240,260" fill="none" stroke={config.accent} strokeOpacity="0.15" strokeWidth="1.5" />
            </svg>
            <div className="relative z-10 flex h-full w-full items-center justify-center">
                <Icon className="h-10 w-10 sm:h-12 sm:w-12" style={{ color: config.accent }} strokeWidth={1.5} />
            </div>
            {title && (
                <span className="absolute bottom-2 left-3 right-3 truncate font-mono text-[10px] font-bold uppercase tracking-widest text-white/60">
                    {title}
                </span>
            )}
        </div>
    );
}
