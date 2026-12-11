// src/features/preferences/AppPreferencesForm.jsx
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/useStore';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { APP_LOCALES, useTranslation } from '../../components/locales';
import { getStatesByCountry } from '../../utils/geoUtils';
import { DISTRICT_TERMINOLOGY } from '../../components/politicalConfig';
import { lookupAddressBoundaries } from '../../api/mockApi';
import { apiFetch } from '../../api/apiClient';
import { ShieldCheck, Info, Lock, Save } from 'lucide-react';
import { cn } from "@/lib/utils";

// 🎛️ Reusable toggle switch component matching the redesign style
const Toggle = ({ checked, onChange }) => (
    <button
        type="button"
        onClick={onChange}
        className={cn(
            "relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none border border-transparent",
            checked ? 'bg-primary-container' : 'bg-surface-container-high dark:border-white/5 border-black/5'
        )}
    >
        <span
            className={cn(
                "pointer-events-none inline-block h-[18px] w-[18px] transform rounded-full transition duration-200 ease-in-out mt-[2px] ml-[2px]",
                checked ? 'translate-x-[20px] bg-white' : 'translate-x-0 dark:bg-[#a34b07] bg-[#c25e14]'
            )}
        />
    </button>
);

export function AppPreferencesForm() {
    const navigate = useNavigate();

    // Zustand Auth Store hooks
    const authUser = useAuthStore((state) => state.user);
    const updateActiveProfile = useAuthStore((state) => state.updateActiveProfile);

    // Zustand State hooks
    const currentTheme = useStore((state) => state.theme);
    const currentLanguage = useStore((state) => state.appLanguage);
    const setTheme = useStore((state) => state.setTheme);
    const setAppLanguage = useStore((state) => state.setAppLanguage);
    const showPersonalHandle = useStore((state) => state.showPersonalHandleOnOrg);
    const setShowPersonalHandle = useStore((state) => state.setShowPersonalHandleOnOrg);

    // Zustand Political Persistence Store links
    const politicalOptIn = useStore((state) => state.politicalOptIn);
    const politicalCountry = useStore((state) => state.politicalCountry);
    const setUserState = useStore((state) => state.setUserState);
    const stateUpdatedAt = useStore((state) => state.stateUpdatedAt);
    const setStateUpdatedAt = useStore((state) => state.setStateUpdatedAt);
    const setStreetAddress = useStore((state) => state.setStreetAddress);
    const userCity = useStore((state) => state.userCity);
    const setUserCity = useStore((state) => state.setUserCity);
    const districtFederal = useStore((state) => state.districtFederal);
    const districtStateLower = useStore((state) => state.districtStateLower);
    const districtStateUpper = useStore((state) => state.districtStateUpper);

    const setPoliticalOptIn = useStore((state) => state.setPoliticalOptIn);
    const setDistrictFields = useStore((state) => state.setDistrictFields);

    // Local Form state buffers
    const [localTheme, setLocalTheme] = useState(currentTheme);
    const [localLanguage, setLocalLanguage] = useState(currentLanguage);
    const [committedTheme, setCommittedTheme] = useState(currentTheme);
    const [committedLanguage, setCommittedLanguage] = useState(currentLanguage);
    const [selectedState, setSelectedState] = useState(
        authUser?.state || authUser?.political_location?.state || ''
    );
    const [localStreetAddress, setLocalStreetAddress] = useState(authUser?.street_address || '');
    const [isResolvingAddress, setIsResolvingAddress] = useState(false);
    const [lookupError, setLookupError] = useState(null);
    const [stateSavedStatus, setStateSavedStatus] = useState(false);
    const [isSavingState, setIsSavingState] = useState(false);
    const [isEditingState, setIsEditingState] = useState(false);
    const [isResettingAddress, setIsResettingAddress] = useState(false);
    const [pendingState, setPendingState] = useState(null);
    const [pendingUnlockLabel, setPendingUnlockLabel] = useState('');
    const [pushEnabled, setPushEnabled] = useState(true);
    const [emailEnabled, setEmailEnabled] = useState(true);
    const [repliesEnabled, setRepliesEnabled] = useState(true);
    const [privateProfile, setPrivateProfile] = useState(false);
    const [twoFactor, setTwoFactor] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    // Calculate active state and local 180-day cooldown based on state_updated_at in profile data
    const activeSavedState = authUser?.state || authUser?.political_location?.state;
    const rawStateUpdatedAt = authUser?.state_updated_at || authUser?.political_location?.state_updated_at || stateUpdatedAt || authUser?.metadata?.state_updated_at;
    const registeredCountry =
        authUser?.country || authUser?.political_location?.country || politicalCountry || 'US';

    const STATE_LOCK_DAYS = 180;

    const stateUnlockDate = useMemo(() => {
        const serverUnlock = authUser?.state_unlock_at || authUser?.political_location?.state_unlock_at;
        if (serverUnlock) {
            const parsed = new Date(serverUnlock);
            if (!isNaN(parsed.getTime())) return parsed;
        }
        if (!rawStateUpdatedAt) return null;
        const lastUpdate = new Date(rawStateUpdatedAt);
        if (isNaN(lastUpdate.getTime())) return null;
        return new Date(lastUpdate.getTime() + STATE_LOCK_DAYS * 86400 * 1000);
    }, [authUser?.state_unlock_at, authUser?.political_location?.state_unlock_at, rawStateUpdatedAt]);

    const cooldownDaysRemaining = useMemo(() => {
        if (!stateUnlockDate) return 0;
        const secondsPassed = Math.floor((new Date() - (stateUnlockDate.getTime() - STATE_LOCK_DAYS * 86400 * 1000)) / 1000);
        const cooldownSeconds = STATE_LOCK_DAYS * 86400;
        if (secondsPassed >= 0 && secondsPassed < cooldownSeconds) {
            return Math.max(1, Math.ceil((cooldownSeconds - secondsPassed) / 86400));
        }
        return 0;
    }, [stateUnlockDate]);

    const serverStateLocked =
        authUser?.state_locked === true || authUser?.political_location?.state_locked === true;
    const isStateLocked = Boolean(activeSavedState) && (serverStateLocked || cooldownDaysRemaining > 0);
    const canEditStreetAddress = Boolean(activeSavedState);

    const formattedUnlockDate = stateUnlockDate
        ? stateUnlockDate.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
        : '';

    const prospectiveUnlockLabelFor = (stateValue) => {
        const unlock = new Date();
        unlock.setDate(unlock.getDate() + STATE_LOCK_DAYS);
        setPendingUnlockLabel(
            unlock.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
        );
        setPendingState(stateValue);
    };

    // Translation interpreter
    const t = useTranslation(currentLanguage);

    // Dynamic country states loaded from the user's registered country
    const states = getStatesByCountry(registeredCountry);
    const districtLabels =
        politicalCountry === 'IN'
            ? { federal: 'MP Constituency', stateUpper: null, stateLower: 'MLA Constituency' }
            : (DISTRICT_TERMINOLOGY[politicalCountry] || DISTRICT_TERMINOLOGY.US);
    const handleSaveState = async (stateValue = selectedState) => {
        const stateToSave = stateValue || selectedState;
        if (!stateToSave) return;

        // 🚨 FRONTEND DATE GUARD: reject state changes during the 6-month lock
        if (isStateLocked && activeSavedState && activeSavedState !== stateToSave) {
            setLookupError(
                `Your state is locked for 6 months. You can change it again after ${
                    formattedUnlockDate || 'the lock window ends'
                }.`
            );
            setPendingState(null);
            return;
        }

        setIsSavingState(true);
        setLookupError(null);
        try {
            const response = await apiFetch('/user/location', {
                method: 'PUT',
                body: JSON.stringify({ state: stateToSave, country: registeredCountry || 'US' })
            });

            // Capture state_updated_at returned from backend or default to current ISO time
            const nowIso = response?.user?.state_updated_at || response?.state_updated_at || new Date().toISOString();
            const unlockIso =
                response?.user?.state_unlock_at ||
                new Date(Date.now() + STATE_LOCK_DAYS * 86400 * 1000).toISOString();

            // Update local profile data to prevent changing state multiple times in the same login
            updateActiveProfile({
                state_updated_at: nowIso,
                state: stateToSave,
                state_locked: response?.user?.state_locked ?? true,
                state_unlock_at: unlockIso,
                street_address: null,
                city_name: null,
                district_l1_id: null,
                district_l2_id: null,
                district_l3_id: null
            });
            setStateUpdatedAt(nowIso);

            // Reset street address & resolved districts info in Zustand store on state change
            setStreetAddress('');
            setLocalStreetAddress('');
            setUserCity('');
            setDistrictFields({
                federal: null,
                stateUpper: null,
                stateLower: null
            });

            setUserState(stateToSave);
            setSelectedState(stateToSave);
            setIsEditingState(false);
            setStateSavedStatus(true);
            setTimeout(() => setStateSavedStatus(false), 4000);
        } catch (err) {
            console.warn('Backend state location update error', err);
            const msg = err?.message || err?.error || "Unable to update your state right now.";
            setLookupError(msg);
        } finally {
            setIsSavingState(false);
        }
    };

    const handleResetStreetAddress = async () => {
        setIsResettingAddress(true);
        setLookupError(null);

        try {
            await apiFetch('/user/location/reset', { method: 'POST' });

            setStreetAddress('');
            setLocalStreetAddress('');
            setUserCity('');
            setDistrictFields({
                federal: null,
                stateUpper: null,
                stateLower: null
            });

            updateActiveProfile({
                street_address: null,
                city_name: null,
                district_l1_id: null,
                district_l2_id: null,
                district_l3_id: null
            });

            setToastMessage({
                type: 'success',
                text: 'Street address and political boundaries reset.'
            });
            setTimeout(() => setToastMessage(null), 4000);
        } catch (err) {
            setLookupError(err?.message || 'Unable to reset your street address right now.');
        } finally {
            setIsResettingAddress(false);
        }
    };

    const handleLookupBoundaries = async () => {
        if (!activeSavedState) {
            setLookupError("Select and save your State / Province above before entering a Street Address.");
            return;
        }
        if (!localStreetAddress || !localStreetAddress.trim()) {
            setLookupError("Please enter a street address first.");
            return;
        }
        setLookupError(null);
        setIsResolvingAddress(true);
        try {
            const result = await lookupAddressBoundaries(localStreetAddress, selectedState, politicalCountry);
            setStreetAddress(result.address);
            setUserCity(result.city);
            setDistrictFields({
                federal: result.districtFederal,
                stateUpper: result.districtStateUpper,
                stateLower: result.districtStateLower
            });
            // Mirror the resolved address onto the authenticated profile so the
            // access gates (profile-driven) open immediately, without a reload.
            updateActiveProfile({
                street_address: result.address,
                city_name: result.city,
                state: result.state || selectedState
            });
            if (selectedState !== result.state && result.state) {
                setUserState(result.state);
                setSelectedState(result.state);
            }
            setToastMessage({ type: 'success', text: 'Boundary telemetry records successfully mapped.' });
            setTimeout(() => setToastMessage(null), 4000);
        } catch (err) {
            setLookupError(err.message || "Failed to resolve boundaries from backend.");
        } finally {
            setIsResolvingAddress(false);
        }
    };

    const handlePreferencesSubmit = async (e) => {
        if (e) e.preventDefault();
        setTheme(localTheme);
        setAppLanguage(localLanguage);
        setCommittedTheme(localTheme);
        setCommittedLanguage(localLanguage);

        try {
            await apiFetch('/api/v1/settings/preferences', {
                method: 'POST',
                body: JSON.stringify({ theme: localTheme, locale: localLanguage })
            });
            setToastMessage({ type: 'success', text: "Application preferences updated and saved to backend DB." });
        } catch (err) {
            console.warn("Failed to persist theme/locale preferences to backend:", err);
            setToastMessage({ type: 'success', text: "Application preferences updated locally." });
        }
        setTimeout(() => setToastMessage(null), 4000);
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-200 max-h-full overflow-y-auto pr-2 no-scrollbar text-left font-sans">

            {/* 🚀 TOAST ALERTS OVERLAY SYSTEM */}
            {toastMessage && (
                <div className={cn(
                    "fixed bottom-24 right-4 md:bottom-6 md:right-6 p-4 rounded-xl border flex items-center gap-3 text-sm font-bold shadow-2xl z-50 animate-in slide-in-from-bottom-4 duration-200",
                    toastMessage.type === 'success'
                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                        : "bg-rose-500/10 border-rose-500/20 text-rose-400"
                )}>
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <span>{toastMessage.text}</span>
                </div>
            )}

            {/* 🌐 1. MULTI-LANGUAGE & THEME SUB-SECTION */}
            <form onSubmit={handlePreferencesSubmit} className="space-y-5 border-b border-white/5 pb-6">
                <div className="border-b border-white/5 pb-3 select-none">
                    <h2 className="text-xl font-black text-text-primary tracking-tight">{t('pref_heading')}</h2>
                    <p className="text-base text-text-secondary mt-0.5 font-medium">{t('pref_desc')}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-extrabold text-text-secondary uppercase tracking-wider select-none">{t('lang_label')}</label>
                        <select
                            value={localLanguage}
                            onChange={(e) => {
                                const newLang = e.target.value;
                                setLocalLanguage(newLang);
                                setAppLanguage(newLang);
                            }}
                            className="w-full bg-surface-container-low border border-border text-base font-bold rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-primary-container cursor-pointer transition-colors"
                        >
                            {Object.keys(APP_LOCALES).map((key) => (
                                <option key={key} value={key} className="bg-surface-container-low">{APP_LOCALES[key].label}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-extrabold text-text-secondary uppercase tracking-wider select-none">{t('theme_label')}</label>
                        <select
                            value={localTheme}
                            onChange={(e) => {
                                const newTheme = e.target.value;
                                setLocalTheme(newTheme);
                                setTheme(newTheme);
                            }}
                            className="w-full bg-surface-container-low border border-border text-base font-bold rounded-xl px-4 py-3 text-text-primary focus:outline-none focus:border-primary-container cursor-pointer transition-colors"
                        >
                            <option value="dark" className="bg-surface-container-low">{t('theme_dark')}</option>
                            <option value="light" className="bg-surface-container-low">{t('theme_light')}</option>
                        </select>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={localTheme === committedTheme && localLanguage === committedLanguage}
                    className="px-5 py-2.5 bg-primary-container text-white font-black text-sm rounded-xl cursor-pointer border-none uppercase tracking-wider disabled:opacity-40 transition-all select-none outline-none active:scale-95"
                >
                    {t('btn_save')}
                </button>
            </form>

            {/* 🛡️ 2. IDENTITY & VERIFICATION ONBOARDING CARDS */}
            <div className="space-y-4 border-b border-white/5 pb-6">
                <div className="flex items-center gap-2 text-text-primary font-bold text-lg select-none">
                    <span className="material-symbols-outlined text-[18px] text-primary-container font-bold">verified</span>
                    <h3 className="uppercase font-mono text-xs tracking-widest text-text-secondary">Identity &amp; Verification</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div onClick={() => navigate('/verify')} className="p-5 bg-surface-container-low border border-white/10 rounded-xl cursor-pointer transition-all hover:border-primary-container/40 flex flex-col justify-between group">
                        <div>
                            <span className="text-base font-extrabold dark:text-white block mb-1 tracking-tight group-hover:text-primary-container transition-colors">Choose Account Role</span>
                            <p className="text-md text-text-secondary font-medium leading-relaxed">Select your category and authenticate credentials with peer review boards.</p>
                        </div>
                        <span className="text-primary-container font-mono font-bold text-[14px] uppercase mt-4 block tracking-wider select-none">Start Onboarding ➔</span>
                    </div>
                    <div onClick={() => navigate('/verify/citizen')} className="p-5 bg-surface-container-low border border-white/10 rounded-xl cursor-pointer transition-all hover:border-primary-container/40 flex flex-col justify-between group">
                        <div>
                            <span className="text-base font-extrabold dark:text-white block mb-1 tracking-tight group-hover:text-primary-container transition-colors">Peer-to-Peer Vouching</span>
                            <p className="text-md text-text-secondary font-medium leading-relaxed">Verify other grassroots citizens in person or get vouched for by local trusted nodes.</p>
                        </div>
                        <span className="text-primary-container font-mono font-bold text-[14px] uppercase mt-4 block tracking-wider select-none">Enter Vouching Desk ➔</span>
                    </div>
                </div>
            </div>
            {/* 📍 3. LOCATION PARAMETERS: STATE/PROVINCE & OPTIONAL STREET ADDRESS LOOKUP */}
            <div className="space-y-5 border-b border-white/5 pb-6">
                <div className="flex items-center justify-between font-bold text-lg select-none">
                    <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px] text-primary-container font-bold">location_on</span>
                        <h3 className="uppercase font-mono text-xs tracking-widest text-text-secondary">Location Parameters</h3>
                    </div>
                    {activeSavedState && (
                        <span className="text-[11px] font-bold text-primary-container bg-primary-container/15 px-3 py-1 rounded-full border border-primary-container/30 flex items-center gap-1.5 animate-in fade-in duration-200 uppercase tracking-wider font-mono">
                            <span className="material-symbols-outlined text-[14px] font-bold">verified</span>
                            Saved State: <strong>{activeSavedState}</strong>
                        </span>
                    )}
                </div>

                {/* 💡 Regional Post Feeds Opt-In Info Banner Box */}
                <div className="p-4 bg-primary-container/10 border border-primary-container/20 rounded-xl flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary-container text-[22px] shrink-0 mt-0.5 font-bold">map</span>
                    <div className="space-y-1">
                        <p className="font-extrabold text-text-primary text-base tracking-tight">
                            State &amp; Regional Post Feeds
                        </p>
                        <p className="text-text-secondary text-md font-medium leading-relaxed">
                            Select and save your State or Province to opt in to state-level feeds, enabling you to view and publish posts specific to your state or regional community.
                        </p>
                    </div>
                </div>

                {/* Option Container: State/Province Selector + Auto-Save Actions Layout Grid */}
                <div className="flex flex-col gap-3">
                    {activeSavedState && !isEditingState ? (
                        <div className="p-5 bg-surface-container-high/20 border border-primary-container/20 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200">
                            <div className="flex items-start gap-3">
                                <span className="material-symbols-outlined text-primary-container text-[24px] shrink-0 font-bold">verified_user</span>
                                <div className="space-y-0.5">
                                    <span className="text-[14px] font-bold text-text-secondary uppercase tracking-wider block">Active Saved State / Province</span>
                                    <span className="text-lg font-black text-text-primary tracking-tight">{activeSavedState}</span>
                                    {isStateLocked && (
                                        <span className="text-sm font-semibold text-amber-500 flex items-center gap-1 mt-1.5 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded w-fit">
                                            <Lock className="w-3.5 h-3.5" />
                                            <span>
                                                Locked until {formattedUnlockDate || 'the 6-month window ends'} • 6-month regional lock
                                            </span>
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isStateLocked}
                                onClick={() => {
                                    if (isStateLocked) return;
                                    setIsEditingState(true);
                                    setSelectedState(activeSavedState || '');
                                    setStateSavedStatus(false);
                                }}
                                className={cn(
                                    "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border flex items-center justify-center gap-1.5 shrink-0 transition-all select-none outline-none font-sans cursor-pointer",
                                    isStateLocked
                                        ? "bg-white/5 text-text-secondary/30 border-transparent cursor-not-allowed opacity-40"
                                        : "bg-surface-container-high border-white/10 text-text-secondary hover:text-white hover:bg-surface-container-highest active:scale-95 shadow-sm"
                                )}
                            >
                                <span className="material-symbols-outlined text-[15px] font-bold">{isStateLocked ? 'lock' : 'edit'}</span>
                                <span>{isStateLocked ? 'Locked' : 'Change State'}</span>
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end w-full">
                            <div className="flex-1 flex flex-col gap-1.5 w-full">
                                <div className="flex items-center justify-between select-none">
                                    <label className="text-xs font-extrabold text-text-secondary uppercase tracking-wider">State / Province</label>
                                </div>
                                <select
                                    value={selectedState}
                                    onChange={(e) => {
                                        const newSt = e.target.value;
                                        if (isStateLocked && activeSavedState && activeSavedState !== newSt) {
                                            setLookupError(`Your state is locked for 6 months. You can change it again after ${formattedUnlockDate || 'the lock window ends'}.`);
                                            return;
                                        }
                                        setSelectedState(newSt);
                                    }}
                                    disabled={isSavingState || isStateLocked}
                                    className="w-full bg-white dark:bg-surface-container-low border border-white/10 dark:border-white/5 rounded-xl py-3 px-4 text-base font-bold text-text-primary focus:outline-none focus:border-primary-container cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                >
                                    <option value="" className="bg-white dark:bg-surface-container-low">Select your state / province</option>
                                    {states.map((st) => <option key={st} value={st} className="bg-white dark:bg-surface-container-low">{st}</option>)}
                                </select>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (isStateLocked && activeSavedState && activeSavedState !== selectedState) return;
                                    if (selectedState) prospectiveUnlockLabelFor(selectedState);
                                }}
                                disabled={!selectedState || isSavingState || isStateLocked}
                                className="px-5 py-3 bg-primary-container hover:bg-primary-container/90 text-white font-black text-sm rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer shrink-0 w-full sm:w-auto font-sans uppercase tracking-wider select-none outline-none active:scale-95 shadow-md"
                            >
                                <Save className="w-4 h-4" />
                                <span>{isSavingState ? 'Saving...' : 'Save State'}</span>
                            </button>
                        </div>
                    )}

                    {stateSavedStatus && (
                        <p className="text-emerald-400 font-semibold text-xs flex items-center gap-1.5 animate-in fade-in duration-200 select-none">
                            <span className="material-symbols-outlined text-[16px] font-bold">check_circle</span>
                            <span>State saved to backend DB successfully. State-specific posting and feeds activated!</span>
                        </p>
                    )}
                    {lookupError && (
                        <p className="text-amber-400 font-semibold text-xs flex items-center gap-1.5 animate-in fade-in duration-200 select-none">
                            <span className="material-symbols-outlined text-[16px] font-bold">warning</span>
                            <span>{lookupError}</span>
                        </p>
                    )}
                </div>
                {/* 🚨 Pop-up Modal Confirmation Overlay for State Selection */}
                {pendingState && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150 select-none">
                        <div className="bg-[#161616] border border-white/10 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl crimson-glow font-sans text-left">
                            <div className="flex items-start gap-3 border-b border-white/10 pb-4">
                                <div className="w-10 h-10 rounded-full bg-primary-container/20 text-primary-container flex items-center justify-center shrink-0">
                                    <span className="material-symbols-outlined text-[22px] font-bold">warning</span>
                                </div>
                                <div>
                                    <h3 className="font-black text-xl text-white tracking-tight uppercase text-sm">Confirm State / Province</h3>
                                    <p className="text-sm text-text-secondary mt-0.5 font-medium">Save <strong className="text-white font-extrabold">{pendingState}</strong> to your network profile?</p>
                                </div>
                            </div>

                            <div className="space-y-3 text-sm text-text-secondary leading-relaxed bg-[#1b1b1b] p-4 rounded-xl border border-white/5">
                                <p className="flex items-start gap-2 text-text-primary font-bold">
                                    <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                    <span>
                                        Once saved, your State / Province will be locked for 6 months
                                        (until {pendingUnlockLabel || 'the 6-month window ends'}) to preserve regional civic
                                        integrity. Are you sure you want to set your state to{' '}
                                        <span className="text-white font-extrabold">{pendingState}</span>?
                                    </span>
                                </p>
                                <p className="flex items-start gap-2 text-text-secondary font-medium">
                                    <span className="material-symbols-outlined text-primary-container text-[18px] shrink-0 mt-px font-bold">refresh</span>
                                    <span>Saving this state clears your previously saved street address, resolved city data parameters, and elective voting district boundaries.</span>
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2 text-xs uppercase tracking-wider font-mono">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPendingState(null);
                                        setSelectedState(authUser?.state || authUser?.political_location?.state || '');
                                    }}
                                    className="px-5 py-2.5 rounded-xl border border-white/10 text-text-secondary hover:text-white hover:bg-white/5 font-bold transition-all cursor-pointer outline-none"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const stateToConfirm = pendingState;
                                        setPendingState(null);
                                        handleSaveState(stateToConfirm);
                                    }}
                                    disabled={isSavingState}
                                    className="px-6 py-2.5 rounded-xl bg-primary-container hover:opacity-95 text-white font-extrabold transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-40 outline-none"
                                >
                                    Confirm &amp; Save
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                {/* 🏠 2. Optional Street Address Section for City & District Boundaries */}
                <div className="pt-4 border-t border-white/5 space-y-4 font-sans text-left">
                    <div className="p-4 bg-surface-container-high/40 border border-white/10 rounded-xl flex items-start gap-3">
                        <span className="material-symbols-outlined text-primary-container text-[22px] shrink-0 mt-0.5 font-bold">location_city</span>
                        <div className="space-y-1">
                            <p className="font-extrabold text-text-primary text-base tracking-tight">
                                Optional: Add Street Address for Local Features &amp; Boundaries
                            </p>
                            <p className="text-text-secondary text-md font-medium leading-relaxed">
                                Adding your street address is optional. It is required, together with your State / Province, to unlock the local business directory and community classifieds. Providing it also lets our backend automatically resolve your exact city and political voting districts.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <label className="text-xs font-extrabold text-text-secondary uppercase tracking-wider select-none">
                            Street Address <span className="text-text-secondary/60 font-normal lowercase">(optional)</span>
                        </label>
                        {!canEditStreetAddress && (
                            <p className="text-xs font-semibold text-amber-500 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[15px] font-bold">info</span>
                                Select and save your State / Province above before entering a Street Address.
                            </p>
                        )}
                        <div className="flex flex-col sm:flex-row gap-3">
                            <input
                                type="text"
                                value={localStreetAddress}
                                onChange={(e) => setLocalStreetAddress(e.target.value)}
                                disabled={!canEditStreetAddress}
                                placeholder={canEditStreetAddress ? "e.g. 100 Congress Ave, Austin, TX" : "Save your State / Province first"}
                                className="flex-1 bg-white dark:bg-surface-container-low border border-white/10 dark:border-white/5 rounded-xl py-3 px-4 text-base font-medium text-text-primary focus:outline-none focus:border-primary-container/60 transition-all placeholder:text-text-secondary/30 disabled:opacity-40 disabled:cursor-not-allowed"
                            />
                            <button
                                type="button"
                                onClick={handleLookupBoundaries}
                                disabled={!canEditStreetAddress || isResolvingAddress || !localStreetAddress.trim()}
                                className="px-5 py-3 bg-surface-container-high hover:bg-surface-container-highest text-text-primary border border-white/10 dark:border-white/5 font-bold text-md rounded-xl transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer shrink-0 outline-none select-none active:scale-95 shadow-sm"
                            >
                                {isResolvingAddress ? (
                                    <>
                                        <span className="material-symbols-outlined text-[18px] animate-spin font-bold">sync</span>
                                        <span>Resolving BE...</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="material-symbols-outlined text-[18px] text-primary-container font-bold">travel_explore</span>
                                        <span>Lookup Boundaries</span>
                                    </>
                                )}
                            </button>
                        </div>
                        {activeSavedState && (localStreetAddress || userCity || districtFederal || districtStateUpper || districtStateLower) && (
                            <button
                                type="button"
                                onClick={handleResetStreetAddress}
                                disabled={isResettingAddress}
                                className="inline-flex w-fit items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-500 transition-colors hover:bg-rose-500/15 disabled:opacity-40"
                            >
                                <span className="material-symbols-outlined text-[16px] font-bold">delete_sweep</span>
                                <span>{isResettingAddress ? 'Resetting...' : 'Reset Street Address & Boundaries'}</span>
                            </button>
                        )}
                        {lookupError && (
                            <p className="text-rose-400 text-xs font-semibold mt-1">{lookupError}</p>
                        )}
                    </div>
                    {/* Display Resolved Backend Boundaries & Unlocked Access privilege cards */}
                    {(activeSavedState && authUser?.street_address && (userCity || districtFederal)) && (
                        <div className="p-4 bg-card dark:bg-[#0c1017] border border-border dark:border-white/10 rounded-xl space-y-3 mt-2 animate-in fade-in duration-200">
                            <div className="flex items-center justify-between border-b border-border dark:border-white/5 pb-2 select-none">
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px] font-bold">verified</span>
                                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-mono">
                                        Resolved Backend Boundaries
                                    </span>
                                </div>
                                <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">BE Synchronized</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-sans select-none">
                                <div className="p-3 bg-muted/50 dark:bg-black/40 border border-border dark:border-white/5 rounded-lg text-left">
                                    <span className="text-muted-foreground block font-bold text-[10px] uppercase mb-0.5 tracking-wider">Resolved City</span>
                                    <span className="font-extrabold text-foreground text-sm tracking-tight flex items-center gap-1">📍 {userCity || 'Not resolved'}</span>
                                </div>
                                <div className="p-3 bg-muted/50 dark:bg-black/40 border border-border dark:border-white/5 rounded-lg text-left">
                                    <span className="text-muted-foreground block font-bold text-[10px] uppercase mb-0.5 tracking-wider">{districtLabels.federal || 'Federal District'}</span>
                                    <span className="font-extrabold text-foreground text-sm tracking-tight flex items-center gap-1"> 🏛️ {districtFederal || 'Not resolved'}</span>
                                </div>
                                {districtLabels.stateUpper && (
                                    <div className="p-3 bg-muted/50 dark:bg-black/40 border border-border dark:border-white/5 rounded-lg text-left">
                                        <span className="text-muted-foreground block font-bold text-[10px] uppercase mb-0.5 tracking-wider">{districtLabels.stateUpper}</span>
                                        <span className="font-extrabold text-foreground text-sm tracking-tight flex items-center gap-1">🏛️ {districtStateUpper || 'Not resolved'}</span>
                                    </div>
                                )}
                                <div className="p-3 bg-muted/50 dark:bg-black/40 border border-border dark:border-white/5 rounded-lg text-left">
                                    <span className="text-muted-foreground block font-bold text-[10px] uppercase mb-0.5 tracking-wider">{districtLabels.stateLower || 'State House (Lower)'}</span>
                                    <span className="font-extrabold text-foreground text-sm tracking-tight flex items-center gap-1">🏛️ {districtStateLower || 'Not resolved'}</span>
                                </div>
                            </div>

                            <div className="pt-1 flex flex-wrap gap-2 text-[10px] uppercase font-mono font-bold select-none tracking-wide">
                                <span className="px-2.5 py-1 bg-primary-container/15 text-primary-container border border-primary-container/20 rounded-full flex items-center gap-1"><span className="material-symbols-outlined text-[14px] font-bold">lock_open</span> Location Feeds Unlocked</span>
                                <span className="px-2.5 py-1 bg-primary-container/15 text-primary-container border border-primary-container/20 rounded-full flex items-center gap-1"><span className="material-symbols-outlined text-[14px] font-bold">storefront</span> Local Hub Access</span>
                                <span className="px-2.5 py-1 bg-primary-container/15 text-primary-container border border-primary-container/20 rounded-full flex items-center gap-1"><span className="material-symbols-outlined text-[14px] font-bold">sell</span> Classifieds Operational</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 🗳️ 4. POLITICAL ENGINE OPT-IN & REPRESENTATION SECTION */}
            <div className="space-y-5 border-b border-white/5 pb-6 text-left mt-6">
                <div className="flex items-center justify-between select-none">
                    <div className="flex items-center gap-3 font-sans">
                        <span className="material-symbols-outlined text-[20px] text-primary-container font-bold">campaign</span>
                        <div className="flex flex-col">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Political &amp; Civic Governance Features</span>
                            <span className="text-md text-text-secondary font-medium">Opt in to civic action networks, governance campaign boards, or run for office platforms</span>
                        </div>
                    </div>
                    <Toggle checked={politicalOptIn} onChange={() => setPoliticalOptIn(!politicalOptIn)} />
                </div>

                {politicalOptIn && (
                    <div className="p-5 bg-gradient-to-r from-[#CC033B]/[0.07] via-card to-card border border-[#CC033B]/25 rounded-2xl space-y-3 animate-in slide-in-from-top-3 duration-200 text-left font-sans text-foreground dark:from-[#CC033B]/15 dark:via-[#17171D] dark:to-[#17171D] dark:border-[#CC033B]/30 dark:text-foreground">
                        <div className="flex items-center justify-between select-none">
                            <div className="flex items-center gap-2 text-[#CC033B] dark:text-[#ff6b8e] font-bold text-sm">
                                <span className="material-symbols-outlined text-[20px] font-bold">how_to_reg</span>
                                <span className="uppercase tracking-wider font-mono text-xs">Vouching Verification Required</span>
                            </div>
                            <span className="text-[10px] font-mono bg-emerald-500/10 text-emerald-700 border border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">Opt-In Active</span>
                        </div>

                        <p className="text-sm text-foreground/85 leading-relaxed font-medium">
                            Political and Civic Governance features are enabled. To protect system integrity and prevent astroturfing, please complete <strong className="font-semibold text-foreground">Peer-to-Peer Vouching</strong> to access governance features including <strong className="font-semibold text-foreground">Organize</strong> and <strong className="font-semibold text-foreground">Civic Assembly</strong> (to run for office or view candidate debate videos).
                        </p>

                        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 select-none">
                            <button
                                type="button"
                                onClick={() => navigate('/verify/citizen')}
                                className="px-5 py-2.5 bg-primary-container hover:bg-primary-container/90 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm border-none outline-none active:scale-95"
                            >
                                <span className="material-symbols-outlined text-[18px] font-bold">verified_user</span>
                                <span>Finish Peer-to-Peer Vouching ➔</span>
                            </button>
                            <span className="text-xs text-muted-foreground font-mono font-medium text-center sm:text-left">
                                Unlocks Organize hubs, Civic Assembly, &amp; Candidate Desk
                            </span>
                        </div>
                    </div>
                )}
            </div>
            {/* 🔔 5. NOTIFICATION TOGGLE OPTIONS */}
            <div className="space-y-4 border-b border-white/5 pb-6 text-left mt-6">
                <div className="flex items-center gap-2 font-bold text-sm select-none">
                    <span className="material-symbols-outlined text-[18px] text-primary-container font-bold">notifications_active</span>
                    <h3 className="uppercase font-mono text-md tracking-widest text-text-secondary">Notifications Channels</h3>
                </div>
                <div className="space-y-4 bg-white dark:bg-surface-container-high/20 border border-white/5 p-4 rounded-xl font-sans">
                    <div className="flex items-center justify-between">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Push Notifications</span>
                            <span className="text-sm text-text-secondary font-medium">Receive push tokens on your active device</span>
                        </div>
                        <Toggle checked={pushEnabled} onChange={() => setPushEnabled(!pushEnabled)} />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/5 pt-3.5">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Email Notifications</span>
                            <span className="text-sm text-text-secondary font-medium">Receive automated contact memos via email</span>
                        </div>
                        <Toggle checked={emailEnabled} onChange={() => setEmailEnabled(!emailEnabled)} />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/5 pt-3.5">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Comment Replies</span>
                            <span className="text-sm text-text-secondary font-medium">Get notified when someone responds to your pulses</span>
                        </div>
                        <Toggle checked={repliesEnabled} onChange={() => setRepliesEnabled(!repliesEnabled)} />
                    </div>
                </div>
            </div>

            {/* 🛡️ 6. PRIVACY & ACCOUNT SECURITY CONTROLS */}
            <div className="space-y-4 border-b border-white/5 pb-6 text-left">
                <div className="flex items-center gap-2 font-bold text-sm select-none">
                    <span className="material-symbols-outlined text-[18px] text-primary-container font-bold">security</span>
                    <h3 className="uppercase font-mono text-md tracking-widest text-text-secondary">Privacy &amp; Security Keys</h3>
                </div>
                <div className="space-y-4 bg-white dark:bg-surface-container-high/20 border border-white/5 p-4 rounded-xl font-sans">
                    <div className="flex items-center justify-between">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Private Profile</span>
                            <span className="text-sm text-text-secondary font-medium">Only approved followers can see your status logs</span>
                        </div>
                        <Toggle checked={privateProfile} onChange={() => setPrivateProfile(!privateProfile)} />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/5 pt-3.5">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Two-Factor Authentication</span>
                            <span className="text-sm text-text-secondary font-medium">Add a secondary verification code signature</span>
                        </div>
                        <Toggle checked={twoFactor} onChange={() => setTwoFactor(!twoFactor)} />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/5 pt-3.5">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Show Handle on Organization Profile</span>
                            <span className="text-sm text-text-secondary font-medium">Expose your personal handle link when publishing for a brand</span>
                        </div>
                        <Toggle checked={showPersonalHandle} onChange={() => setShowPersonalHandle(!showPersonalHandle)} />
                    </div>
                </div>
            </div>

            {/* 🎨 7. APPEARANCE MANAGEMENT SUB-SECTION */}
            <div className="space-y-4 border-b border-white/5 pb-6 text-left">
                <div className="flex items-center gap-2 font-bold text-sm select-none">
                    <span className="material-symbols-outlined text-[18px] text-primary-container font-bold">palette</span>
                    <h3 className="uppercase font-mono text-md tracking-widest text-text-secondary">Appearance Settings</h3>
                </div>
                <div className="space-y-4 bg-white dark:bg-surface-container-high/20 border border-white/5 p-4 rounded-xl font-sans">
                    <div className="flex items-center justify-between">
                        <div className="flex flex-col text-left">
                            <span className="text-base font-extrabold text-text-primary tracking-tight">Dark Mode</span>
                            <span className="text-sm text-text-secondary font-medium">Use dark theme across the application context</span>
                        </div>
                        <Toggle
                            checked={localTheme === 'dark'}
                            onChange={() => {
                                const nextTheme = localTheme === 'dark' ? 'light' : 'dark';
                                setLocalTheme(nextTheme);
                                setTheme(nextTheme);
                            }}
                        />
                    </div>
                </div>
            </div>

            {/* 🧭 8. MASTER CONTROL ACTION BUTTONS BAR ROW */}
            <div className="flex items-center gap-4 pt-4 select-none w-full justify-end font-mono text-xs uppercase tracking-wider font-bold">
                <button
                    type="button"
                    onClick={(e) => {
                        handlePreferencesSubmit(e);
                        navigate('/home');
                    }}
                    disabled={localTheme === committedTheme && localLanguage === committedLanguage}
                    className="flex items-center gap-2 bg-primary-container text-white px-8 py-3.5 rounded-xl font-black hover:brightness-110 active:scale-95 transition-all crimson-glow cursor-pointer border-none shadow-md outline-none disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    <span className="material-symbols-outlined text-[16px] font-bold">save</span>
                    <span>Save Changes</span>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        if (localTheme !== committedTheme) {
                            setLocalTheme(committedTheme);
                            setTheme(committedTheme);
                        }
                        if (localLanguage !== committedLanguage) {
                            setLocalLanguage(committedLanguage);
                            setAppLanguage(committedLanguage);
                        }
                        navigate('/home');
                    }}
                    className="bg-surface-container-high border border-white/10 dark:border-white/5 hover:bg-surface-container-highest text-text-primary px-8 py-3.5 rounded-xl font-black transition-all cursor-pointer outline-none active:scale-95 text-xs font-bold font-mono"
                >
                    <span>Cancel</span>
                </button>
            </div>

        </div>
    );
}