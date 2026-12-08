// src/pages/CommunitiesPage.jsx
import { useState, useEffect } from 'react';
import { useStore } from '../../store/useStore';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { CommunitiesFeed } from '../../features/communities/CommunitiesFeed';
import { getLocalJurisdictions } from '../../utils/jurisdictionUtils';

export const CommunitiesPage = () => {
    // 🎛️ Pull dynamic geographic state settings natively out of your unified useStore
    const activeTab = useStore((state) => state.communitiesTab);
    const setActiveTab = useStore((state) => state.setCommunitiesTab);
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const currentUser = useAuthStore((state) => state.user);
    const politicalCountry = useStore((state) => state.politicalCountry);
    const districtFederal = useStore((state) => state.districtFederal);
    const districtStateUpper = useStore((state) => state.districtStateUpper);
    const districtStateLower = useStore((state) => state.districtStateLower);
    const userCity = useStore((state) => state.userCity);
    const userState = useStore((state) => state.userState);

    const localJurisdictions = getLocalJurisdictions(currentUser, {
        politicalCountry,
        districtFederal,
        districtStateUpper,
        districtStateLower,
        userCity,
        userState,
    });

    // Dynamic Country Tab Labeling (ipapi.co integration with fallback to "Country")
    const [countryName, setCountryName] = useState('Country');

    useEffect(() => {
        let isMounted = true;

        async function fetchCountry() {
            try {
                const response = await fetch('https://ipapi.co/json/');
                if (!response.ok) {
                    throw new Error('Failed to fetch country from ipapi');
                }
                const data = await response.json();
                if (isMounted && data?.country_name) {
                    setCountryName(data.country_name);
                }
            } catch {
                if (isMounted) {
                    setCountryName('Country');
                }
            }
        }

        fetchCountry();

        return () => {
            isMounted = false;
        };
    }, []);

    const tabs = isAuthenticated
        ? ['Local', 'State', countryName, 'World']
        : [countryName, 'World'];

    useEffect(() => {
        if (!isAuthenticated && (activeTab === 'Local' || activeTab === 'State')) {
            setActiveTab(countryName);
        }
    }, [isAuthenticated, activeTab, setActiveTab, countryName]);

    return (
        <div className="max-w-[1280px] mx-auto flex flex-col lg:flex-row gap-12">

            {/* 📋 Left Column: Feed Presentation Framework */}
            <div className="flex-1 flex flex-col gap-6 max-w-3xl">
                {/* Header & Description */}
                <div className="mb-0">
                    <h1 className="font-headline-lg text-3xl font-extrabold text-text-primary mb-2">
                        Communities Feed
                    </h1>
                    <p className="text-text-secondary font-body-md text-lg font-semibold leading-relaxed">
                        Stay informed about concerning issues and voices in your geographic area. Select a scope to view posts.
                    </p>
                </div>

                {/* Geographic Tabs Navigation Selection Row */}
                <div className="flex gap-3 overflow-x-auto py-0 px-1 no-scrollbar border-b border-white/5 mb-0" role="tablist">
                    {tabs.map((tab) => {
                        const isCountryTab = tab === countryName;
                        const isActive = activeTab === tab || (isCountryTab && (activeTab === 'Country' || activeTab === countryName));
                        return (
                            <button
                                key={tab}
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveTab(tab)}
                                className={`px-6 py-2 rounded-full font-bold text-label-md transition-all duration-200 whitespace-nowrap cursor-pointer border ${isActive
                                    ? 'bg-primary-container text-white border-primary-container crimson-glow'
                                    : 'bg-surface-container-high text-text-secondary hover:text-text-primary border-white/5 hover:border-white/10'
                                    }`}
                            >
                                {tab}
                            </button>
                        );
                    })}
                </div>

                {/* ⚡ DECENTRALIZED VIRTUALIZED FEED INNER ARCHITECTURE CONTAINER */}
                {activeTab === 'Local' && (
                    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-text-secondary">
                                <span className="material-symbols-outlined text-[16px] text-primary-container">map</span>
                                Your local jurisdictions
                            </div>
                            <span className="rounded-full border border-border bg-surface-container-low px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-text-secondary">
                                {localJurisdictions.country === 'IN' ? 'MP / MLA + City' : 'Congress / State Senate / State House + City'}
                            </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {localJurisdictions.items.length > 0 ? (
                                localJurisdictions.items.map((item) => (
                                    <span
                                        key={item.key}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-primary-container/20 bg-primary-container/10 px-2.5 py-1.5 text-[11px] font-bold text-primary-container"
                                    >
                                        <span className="text-[9px] font-mono uppercase tracking-wider opacity-70">{item.label}</span>
                                        <span className="text-text-primary">{item.value}</span>
                                    </span>
                                ))
                            ) : (
                                <span className="text-xs text-text-secondary">
                                    Add your city and districts in Settings to personalize the Local feed.
                                </span>
                            )}
                        </div>
                    </div>
                )}

                <CommunitiesFeed countryName={countryName} />

            </div>

            {/* 🗺️ Right Sidebar Widgets & Geo-Overlays */}
            <aside className="w-full lg:w-80 flex flex-col gap-6">

                {/* Local Organizing Node Visual Map Container */}
                <div className="glass-panel rounded-xl overflow-hidden flex flex-col h-80 bg-surface-container-low border border-white/5">
                    <div className="p-4 border-b border-white/5 flex items-center justify-between bg-surface-container-lowest/50">
                        <h5 className="font-label-md text-text-primary font-bold text-lg">Organizing Nodes</h5>
                        <span className="text-on-surface-variant text-[15px]">District 9</span>
                    </div>
                    <div className="flex-grow relative">
                        <div
                            className="absolute inset-0 bg-cover bg-center opacity-25 mix-blend-luminosity"
                            style={{ backgroundImage: "url('https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=400&q=80')" }}
                        ></div>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="relative">
                                <div className="w-16 h-16 bg-primary-container/10 rounded-full animate-pulse flex items-center justify-center">
                                    <div className="w-8 h-8 bg-primary-container/20 rounded-full flex items-center justify-center">
                                        <div className="w-2 h-2 bg-primary-container rounded-full shadow-[0_0_15px_rgba(204,0,0,0.8)]"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="absolute bottom-4 left-4 right-4 glass-panel bg-background/80 backdrop-blur-md p-3 rounded-xl flex items-center justify-between border-white/10">
                            <div className="text-[14px] font-bold text-text-primary">12 Active Projects</div>
                            <button
                                onClick={() => alert('Opening interactive geographic nodes map...')}
                                className="bg-primary-container text-white px-3 py-1 rounded-lg text-[14px] font-bold shadow-lg shadow-primary-container/20"
                            >
                                Map
                            </button>
                        </div>
                    </div>
                </div>

                {/* Trending Coalitions Metric Feed Panel */}
                <div className="glass-panel rounded-xl p-6 bg-surface-container-low border border-white/5">
                    <h4 className="text-lg font-bold text-text-primary mb-4 uppercase tracking-wider">Trending Coalitions</h4>
                    <div className="space-y-4">
                        <div className="space-y-1 cursor-pointer group" onClick={() => alert('Navigating to #PublicWaterRights feed...')}>
                            <p className="text-text-secondary text-[16px] font-bold uppercase tracking-widest">Environment · National</p>
                            <h5 className="text-text-primary font-bold group-hover:text-primary-container transition-colors text-sm">#PublicWaterRights</h5>
                            <p className="text-text-secondary text-[15px]">15.4k active organizers</p>
                        </div>
                        <div className="space-y-1 cursor-pointer group" onClick={() => alert('Navigating to Gig Worker Union node...')}>
                            <p className="text-text-secondary text-[16px] font-bold uppercase tracking-widest">Labor · Regional</p>
                            <h5 className="text-text-primary font-bold group-hover:text-primary-container transition-colors text-sm">Gig Worker Union</h5>
                            <p className="text-text-secondary text-[15px]">8.2k active nodes</p>
                        </div>
                    </div>
                </div>
            </aside>

        </div>
    );
};
