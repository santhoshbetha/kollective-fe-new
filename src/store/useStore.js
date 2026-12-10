import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { persist, createJSONStorage } from 'zustand/middleware';

const normalizeTheme = (themeName) => {
  const raw = String(themeName || '').toLowerCase();
  return raw.startsWith('light') ? 'light' : 'dark';
};

const applyThemeToDOM = (themeName) => {
  if (typeof window !== 'undefined') {
    const root = window.document.documentElement;
    const normalized = normalizeTheme(themeName);
    root.classList.remove('light', 'dark');
    root.classList.add(normalized);
  }
};

const getInitialTheme = () => {
  const saved = localStorage.getItem('kollective-theme');
  const initial = normalizeTheme(saved || 'dark');
  applyThemeToDOM(initial);
  return initial;
};

// Location identity is account-scoped profile data. It must never be restored
// from disk, or a stale value (e.g. "TX" saved by a previous session) would
// unlock Local Businesses / Classifieds for a user whose profile has no state.
export const PERSISTED_LOCATION_KEYS = [
  'userState',
  'stateUpdatedAt',
  'streetAddress',
  'userCity',
  'districtFederal',
  'districtStateLower',
  'districtStateUpper'
];

export const stripPersistedLocationState = (persisted) => {
  if (!persisted || typeof persisted !== 'object') return {};
  const next = { ...persisted };
  PERSISTED_LOCATION_KEYS.forEach((key) => delete next[key]);
  return next;
};

export const useStore = create(
  persist(
    immer((set) => ({
      // 🎨 1. CORE UI LAYOUT STATE
      // Theme State 
      theme: getInitialTheme(),
      appLanguage: 'en-US',    // 'en-US' | 'es-ES' | 'fr-FR'

      // Volatile Modal & Scroll States
      activeSearchQuery: '',

      setTheme: (nextTheme) => set(() => {
        const normalized = normalizeTheme(nextTheme);
        localStorage.setItem('kollective-theme', normalized);
        applyThemeToDOM(normalized);
        return { theme: normalized };
      }),

      toggleTheme: () => set((state) => {
        const isLightVariant = state.theme.startsWith('light');
        const nextTheme = isLightVariant ? 'dark' : 'light';
        localStorage.setItem('kollective-theme', nextTheme);
        applyThemeToDOM(nextTheme);
        return { theme: nextTheme };
      }),

      setAppLanguage: (targetLang) =>
        set((state) => {
          state.appLanguage = targetLang;
        }),

      // Modal Control States
      isCreatePostOpen: false,

      // Organization Preferences
      showPersonalHandleOnOrg: true,
      setShowPersonalHandleOnOrg: (show) => set({ showPersonalHandleOnOrg: show }),

      // Home Feed State persistence
      homeFeedTab: 'All Activity',
      homeFeedScroll: 0,
      setHomeFeedTab: (tab) => set({ homeFeedTab: tab }),
      setHomeFeedScroll: (scroll) => set({ homeFeedScroll: scroll }),

      // Communities State persistence
      communitiesTab: 'Local',
      communitiesScroll: 0,
      setCommunitiesTab: (tab) => set({ communitiesTab: tab }),
      setCommunitiesScroll: (scroll) => set({ communitiesScroll: scroll }),

      // Polls State persistence
      pollsTab: 'Local',
      pollsScroll: 0,
      setPollsTab: (tab) => set({ pollsTab: tab }),
      setPollsScroll: (scroll) => set({ pollsScroll: scroll }),

      // Events State persistence
      eventsScroll: 0,
      setEventsScroll: (scroll) => set({ eventsScroll: scroll }),

      // Deeply Nested Layout Spaces and Action Modifiers 
      navigation: {
        activeTimeline: 'home',
        sidebarExpanded: true,
      },
      setTimeline: (timeline) =>
        set((state) => {
          state.navigation.activeTimeline = timeline;
        }),
      toggleSidebar: () =>
        set((state) => {
          state.navigation.sidebarExpanded = !state.navigation.sidebarExpanded;
        }),

      compose: {
        isOpen: false, // Unified modal trigger state
        drafts: {
          home: '',
          direct: '',
        },
      },
      resetCompose: () =>
        set((state) => {
          state.compose.isOpen = false;
          state.compose.drafts.home = '';
        }),
      updateDraft: (type, text) =>
        set((state) => {
          state.compose.drafts[type] = text;
        }),
      // Composite Modal Resets
      setCreatePostOpen: (isOpen) =>
        set((state) => {
          state.compose.isOpen = isOpen;
          state.isCreatePostOpen = isOpen;
        }),
      setComposeOpen: (isOpen) =>
        set((state) => {
          state.compose.isOpen = isOpen;
          state.isCreatePostOpen = isOpen;
        }),


      modals: {
        activeModal: null, // 'settings' | 'profile' | null
        hoverCardData: null,
        juryAlert: null,   // Real-time Elixir platform summons data placeholder
      },
      openModal: (modalName) =>
        set((state) => {
          state.modals.activeModal = modalName;
        }),
      setHoverCard: (data) =>
        set((state) => {
          state.modals.hoverCardData = data;
        }),
      // Real-Time Platform Summons Setter
      setJuryAlert: (alert) =>
        set((state) => {
          state.modals.juryAlert = alert;
        }),

      // =========================================================================
      // 🗳️ PERSISTENT POLITICAL OPT-IN CONFIGURATION VARIABLES
      // =========================================================================
      politicalOptIn: false,
      politicalCountry: 'US', // 'US' | 'CA' | 'GB' | 'IN' | 'MX' | 'AR' | 'BR' | 'CO' | 'CL' | 'VE' | 'PE' | 'EC' | 'UY' | 'PY' | 'BO' | 'HN' | 'NI' | 'CR' | 'PA' | 'DO' | 'PR'
      userState: '',
      stateUpdatedAt: null,
      streetAddress: '',
      userCity: '',
      districtFederal: '',
      districtStateLower: '',
      districtStateUpper: '',

      // Clears all account-scoped location mirrors. Called on logout and
      // whenever the authenticated identity changes.
      resetLocationAccess: () => set((state) => {
        PERSISTED_LOCATION_KEYS.forEach((key) => {
          state[key] = key === 'stateUpdatedAt' ? null : '';
        });
      }),

      setUserState: (userState) => set((state) => {
        state.userState = userState;
      }),

      setStateUpdatedAt: (timestamp) => set((state) => {
        state.stateUpdatedAt = timestamp;
      }),

      setStreetAddress: (streetAddress) => set((state) => {
        state.streetAddress = streetAddress;
      }),

      setUserCity: (userCity) => set((state) => {
        state.userCity = userCity;
      }),

      setPoliticalOptIn: (optIn) => set((state) => {
        state.politicalOptIn = optIn;
        if (!optIn) {
          // Zero out telemetry data keys if a citizen explicitly chooses to opt out
          state.districtFederal = '';
          state.districtStateLower = '';
          state.districtStateUpper = '';
        }
      }),

      setPoliticalCountry: (country) => set((state) => {
        state.politicalCountry = country;
        state.districtFederal = '';
        state.districtStateLower = '';
        state.districtStateUpper = '';
      }),

      setDistrictFields: (fields) => set((state) => {
        if (fields.federal !== undefined) state.districtFederal = fields.federal;
        if (fields.stateLower !== undefined) state.districtStateLower = fields.stateLower;
        if (fields.stateUpper !== undefined) state.districtStateUpper = fields.stateUpper;
      }),

    })),
    {
      name: 'kollective-app-state-matrix',
      storage: createJSONStorage(() => localStorage),
      version: 2,

      // Drop location keys persisted by older builds so they can never unlock
      // location-gated features after logout / account switching.
      migrate: (persisted) => stripPersistedLocationState(persisted),

      // 🎯 Select exactly what keys cross the storage matrix down into local storage disk blocks
      partialize: (state) => ({
        theme: state.theme,
        appLanguage: state.appLanguage,
        homeFeedTab: state.homeFeedTab,
        communitiesTab: state.communitiesTab,
        politicalOptIn: state.politicalOptIn,
        politicalCountry: state.politicalCountry
      }),
    }
  )
);


