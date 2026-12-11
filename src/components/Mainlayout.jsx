import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/auth/useAuthStore';
import { useLogout } from '../store/auth/useLogout';
import { useStore } from '../store/useStore';
//import { useTimelineSocket } from '../hooks/useTimelineSocket';
import { CreatePostModal } from './modals/CreatePostModal';
import AccountSwitcher from './accounts/AccountSwitcher';
import { UserAvatar } from './accounts/UserAvatar';
import { useNotificationListener } from '../features/notifications/useNotificationListener';
import { useSocket } from '../context/PhoenixSocketContext';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogClose,
    DialogFooter
} from './ui/Dialog';
import { Button } from './ui/button';
import { DirectMessageDrawer } from '../features/conversations/DirectMessageDrawer';
import { GlobalSearchBar } from '../features/search/GlobalSearchBar';
import { deriveLocalAccess } from '../utils/localAccess';

export const MainLayout = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const currentPath = location.pathname;

    // 🔐 Auth Store Selectors (Zustand)
    const user = useAuthStore((state) => state.user);
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const logout = useLogout();

    // 🎨 UI Store Selectors (Zustand + Immer)
    const theme = useStore((state) => state.theme);
    const toggleTheme = useStore((state) => state.toggleTheme);
    const isCreateOpen = useStore((state) => state.compose.isOpen);
    const setIsCreateOpen = useStore((state) => state.setCreatePostOpen);
    //const juryAlert = useStore((state) => state.modals.juryAlert);
    //const setJuryAlert = useStore((state) => state.setJuryAlert);

    // 📡 Real-time persistent Elixir channel push listener connection
    //useTimelineSocket();
    useNotificationListener();

    // 🔔 Real-time socket notification state
    const { unreadCount, latestNotification, setLatestNotification } = useSocket();

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [isLoginPromptOpen, setIsLoginPromptOpen] = useState(false);

    const handleVoiceInClick = () => {
        if (!isAuthenticated) {
            setIsLoginPromptOpen(true);
        } else {
            setIsCreateOpen(true);
        }
    };

    // Close mobile drawer automatically on path shifts
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMobileMenuOpen(false);
    }, [currentPath]);

    const userState = useStore((state) => state.userState);
    const streetAddress = useStore((state) => state.streetAddress);
    const politicalOptIn = useStore((state) => state.politicalOptIn);

    const isVouched = Boolean(
        user?.feature_flags?.is_vouched ||
        user?.feature_flags?.is_peer_vouched ||
        (user?.feature_flags?.vouch_count && user.feature_flags?.vouch_count >= 1) ||
        (user?.feature_flags?.account_tier && user.feature_flags?.account_tier > 0) // ||
        //(typeof window !== 'undefined' && parseInt(localStorage.getItem('mock_vouch_count') || '0', 10) >= 1)
    );

    const hasAddressOrCoords = Boolean((streetAddress && streetAddress.trim()) || user?.street_address || user?.latitude);
    const hasState = Boolean((userState && userState.trim()) || user?.state || user?.origin_state);
    const isOrganization = activeAccount?.type === 'organization';
    const canAccessLocalizedFeatures = hasAddressOrCoords || hasState;
    // Local Businesses & Classifieds need BOTH a state and a street address
    // saved on the authenticated profile.
    const { canAccessLocalCommerce } = deriveLocalAccess({ user });
    const canAccessCivicAssembly = isAuthenticated && politicalOptIn && isVouched;

    const resetLocationAccess = useStore((state) => state.resetLocationAccess);
    const setUserState = useStore((state) => state.setUserState);
    const setStreetAddress = useStore((state) => state.setStreetAddress);
    const setUserCity = useStore((state) => state.setUserCity);

    // Account-scoped location mirror: clear on identity change, then hydrate
    // only from the authenticated profile (never from disk).
    useEffect(() => {
        resetLocationAccess();
        if (user?.state) setUserState(user.state);
        if (user?.street_address) setStreetAddress(user.street_address);
        if (user?.city_name) setUserCity(user.city_name);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const navItems = [
        { name: 'Home', path: '/home', icon: 'home' },
        { name: 'Communities', path: '/communities', icon: 'communities' },
        // Authenticated-only feature links. These are hidden entirely for
        // logged-out visitors, even if a stale address/state exists locally.
        ...(isAuthenticated && canAccessLocalizedFeatures ? [{ name: 'Events', path: '/events', icon: 'calendar_today' }] : []),
        ...(isAuthenticated && canAccessLocalizedFeatures ? [{ name: 'My Schedule', path: '/calendar', icon: 'event_available' }] : []),
        { name: 'Polls', path: '/polls', icon: 'poll' },
        { name: 'Explore', path: '/explore', icon: 'explore' },
        ...(isAuthenticated && canAccessLocalCommerce && !isOrganization ? [{ name: 'Local Businesses', path: '/businesses', icon: 'storefront' }] : []),
        ...(isAuthenticated && canAccessLocalCommerce ? [{ name: 'Classifieds', path: '/classifieds', icon: 'newspaper' }] : []),
        ...(isAuthenticated ? [{ name: 'Organize', path: '/organize', icon: 'campaign' }] : []),
        ...(canAccessCivicAssembly ? [{ name: 'Civic Assembly', path: '/campaigns/local', icon: 'groups' }] : []),
        ...(isAuthenticated ? [{ name: 'Messages', path: '/messages', icon: 'chat' }] : []),
        ...(isAuthenticated ? [{ name: 'Bookmarks', path: '/bookmarks', icon: 'bookmark' }] : []),
        ...(isAuthenticated ? [{ name: 'Notifications', path: '/notifications', icon: 'notifications' }] : []),
        ...(isAuthenticated ? [{ name: 'Settings', path: '/settings', icon: 'settings' }] : []),
    ];

    const adminNavItems = [];
    if (user && (user.feature_flags?.role === 'root_admin' || user.feature_flags?.role === 'admin')) {
        adminNavItems.push({ name: 'Root Desk', path: '/admin/root', icon: 'shield_person' });
        adminNavItems.push({ name: 'Ops Desk', path: '/admin/moderation', icon: 'gavel' });
    } else if (user && user.feature_flags?.role === 'moderator') {
        adminNavItems.push({ name: 'Ops Desk', path: '/admin/moderation', icon: 'gavel' });
    }

    const allNavItems = [...navItems, ...adminNavItems];

    const handleLogoutClick = (e) => {
        e.stopPropagation();
        logout(() => navigate('/'));
    };

    return (
        <div className={`${theme === 'dark' ? 'dark' : ''} bg-surface text-text-primary min-h-screen custom-scrollbar flex flex-col`}>

            {/* 🖥️ Side Navigation Shell - Desktop */}
            <aside className="fixed left-0 top-0 h-screen w-72 bg-surface-container-lowest bg-transparent border-r border-white/5 hidden md:flex flex-col z-50">
                <div className="flex flex-col gap-2 p-6 h-full">
                    {/* Logo */}
                    <div onClick={() => navigate('/')} className="mb-8 px-2 flex items-center gap-0 cursor-pointer hover:opacity-90">
                        <img src="/Shield&WINGS.png" alt="Kollective Logo" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 object-contain" />
                        <span className="text-xl font-bold sm:inline-block bg-[#CC033B] bg-clip-text text-transparent"
                            style={{ fontSize: "28px", fontFamily: "Protest Riot, sans-serif" }}>
                            Kollective
                        </span>
                    </div>

                    {/* Navigation Links */}
                    <nav className="flex flex-col gap-1 overflow-y-auto max-h-[calc(100vh-160px)] pr-1 scrollbar-thin">
                        {allNavItems.map((item) => {
                            const isActive = currentPath === item.path ||
                                (item.path === '/home' && currentPath.startsWith('/post')) ||
                                (item.path === '/settings' && currentPath.startsWith('/settings')) ||
                                (item.path === '/events' && currentPath.startsWith('/events')) ||
                                (item.path === '/classifieds' && currentPath.startsWith('/classifieds'));
                            return (
                                <Link
                                    key={item.name}
                                    to={item.path}
                                    className={`flex items-center gap-4 rounded-xl px-4 py-3 transition-all active:scale-[0.98] ${isActive
                                        ? 'text-text-primary bg-surface-container-high/40 border-r-4 border-primary-container font-bold'
                                        : 'text-text-secondary hover:bg-surface-container-highest/20 hover:text-text-primary font-semibold'
                                        }`}
                                >
                                    <span
                                        className="material-symbols-outlined"
                                        style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                                    >
                                        {item.icon}
                                    </span>
                                    <span className="font-label-md text-label-md">{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                    {/* Create Button & User Card */}
                    <div className="mt-auto">
                        <Button
                            onClick={handleVoiceInClick}
                            variant="default"
                            className="w-full bg-primary-container text-white font-bold text-label-md py-4 rounded-xl crimson-glow cursor-pointer
                            hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                            <span className="material-symbols-outlined text-[20px]">add_circle</span>
                            Voice In
                            <span className="sr-only">Compose</span>
                        </Button>

                        {user && (
                            <div
                                onClick={() => {
                                    const username = (activeAccount?.handle || user.handle || 'user').replace('@', '');
                                    navigate(`/profile/${username}`, { state: { fromCard: true } });
                                }}
                                className="mt-6 p-3.5 bg-surface-container-low rounded-xl border border-white/5 flex items-center gap-3 cursor-pointer hover:bg-surface-container-high/40 transition-colors"
                            >
                                <div className="relative flex-shrink-0">
                                    <UserAvatar
                                        user={activeAccount || user}
                                        name={activeAccount?.name || user?.name}
                                        avatar={activeAccount?.avatar || user?.avatar}
                                        className="w-10 h-10"
                                        showStatus={false}
                                    />
                                    <span
                                        className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-surface z-10 ${!activeAccount || activeAccount.type === 'personal' ? 'bg-primary-container' : 'bg-amber-400'
                                            }`}
                                    />
                                </div>
                                <div className="overflow-hidden min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <p className="font-label-md text-label-md truncate text-text-primary">
                                            {activeAccount?.name || user.name}
                                        </p>
                                    </div>
                                    <p data-testid="own-handle" className="font-label-sm text-label-sm text-text-secondary truncate">
                                        {activeAccount?.handle || user.handle}
                                    </p>
                                </div>
                                <button
                                    onClick={handleLogoutClick}
                                    title="Log out (Return to Landing)"
                                    className="material-symbols-outlined text-text-secondary hover:text-white ml-auto text-[20px] cursor-pointer"
                                >
                                    logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </aside>

            {/* 📱 Mobile Drawer backdrop sliding overlay */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-[60] flex md:hidden">
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
                    <aside className="relative flex flex-col w-72 max-w-xs bg-surface-container-lowest h-[100dvh] max-h-[100dvh] overflow-y-auto overscroll-contain p-6 pb-24 text-text-primary border-r border-white/5 animate-in slide-in-from-left duration-300">
                        <div className="mb-8 flex items-center justify-between">
                            <div onClick={() => navigate('/')} className="flex items-center">
                                <img src="/Shield&WINGS.png" alt="Kollective Logo" className="h-10 w-10 shrink-0 object-contain" />
                                <span className="text-xl font-bold sm:inline-block bg-[#CC033B] dark:text-white bg-clip-text text-transparent"
                                    style={{ fontSize: "24px", fontFamily: "Protest Riot, sans-serif" }}>
                                    Kollective
                                </span>
                            </div>
                            <button onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation menu" className="flex h-10 w-10 items-center justify-center rounded-lg">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <nav className="flex flex-col gap-2">
                            {allNavItems.map((item) => (
                                <Link
                                    key={item.name}
                                    to={item.path}
                                    className={`flex min-h-[44px] items-center gap-4 rounded-xl px-4 py-3 text-sm ${currentPath === item.path
                                        ? 'text-text-primary bg-surface-container-high/40 border-r-4 border-primary-container font-bold'
                                        : 'text-text-secondary hover:text-text-primary font-semibold'
                                        }`}
                                >
                                    <span className="material-symbols-outlined">{item.icon}</span>
                                    <span>{item.name}</span>
                                </Link>
                            ))}
                        </nav>

                        {user && (
                            <div className="mt-auto pt-4 border-t border-white/5 flex flex-col gap-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-[11px] uppercase font-bold tracking-wider text-text-secondary">Identity Context</span>
                                    <AccountSwitcher compact />
                                </div>
                                <div
                                    onClick={() => {
                                        const username = (activeAccount?.handle || user.handle || 'user').replace('@', '');
                                        navigate(`/profile/${username}`, { state: { fromCard: true } });
                                    }}
                                    className="flex items-center gap-3 cursor-pointer hover:opacity-85 transition-opacity p-2 rounded-xl bg-surface-container-low"
                                >
                                    <UserAvatar
                                        user={activeAccount || user}
                                        name={activeAccount?.name || user?.name}
                                        avatar={activeAccount?.avatar || user?.avatar}
                                        className="w-10 h-10"
                                        showStatus={false}
                                    />
                                    <div className="overflow-hidden min-w-0">
                                        <p className="font-bold text-sm truncate text-text-primary">{activeAccount?.name || user.name}</p>
                                        <p data-testid="own-handle" className="text-xs text-text-secondary truncate">{activeAccount?.handle || user.handle}</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    data-testid="mobile-drawer-logout-btn"
                                    onClick={handleLogoutClick}
                                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-[20px]">logout</span>
                                    Log out
                                </button>
                            </div>
                        )}
                    </aside>
                </div>
            )}

            {/* 🧭 Top Header Fixed Bar */}
            <header className="fixed top-0 w-full z-40 bg-surface/95 backdrop-blur-xl border-b border-white/5 md:ml-72 md:w-[calc(100%-16rem)]">
                <div className="flex justify-between items-center pl-6 pr-12 h-16 w-full max-w-7xl mx-auto">
                    <div className="flex items-center gap-1 md:hidden">
                        <button onClick={() => setMobileMenuOpen(true)} data-testid="mobile-menu-btn" aria-label="Open navigation menu" className="flex h-10 w-10 items-center justify-center text-text-primary focus:outline-none">
                            <span className="material-symbols-outlined">menu</span>
                        </button>
                        <div onClick={() => navigate('/')} className="flex items-center cursor-pointer">
                            <img src="/Shield&WINGS.png" alt="Kollective Logo" className="h-9 w-9 shrink-0 object-contain" />
                        </div>
                    </div>

                    <div className="hidden md:flex flex-1 items-center max-w-xl mx-4">
                        <GlobalSearchBar />
                    </div>

                    {isAuthenticated && (
                        <div className="flex items-center gap-3 sm:gap-4">
                            {/* 🔄 Interactive Account Switcher */}
                            <AccountSwitcher />

                            <button
                                onClick={toggleTheme}
                                data-testid="theme-toggle-btn"
                                className="flex items-center gap-1 cursor-pointer text-text-secondary hover:text-text-primary transition-colors focus:outline-none bg-transparent border-none"
                                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            >
                                <span className="material-symbols-outlined text-[22px]">
                                    {theme === 'dark' ? 'light_mode' : 'dark_mode'}
                                </span>
                            </button>

                            <div onClick={() => navigate('/notifications')} className="relative cursor-pointer text-text-secondary hover:text-white transition-colors p-1 flex items-center justify-center">
                                <span className="material-symbols-outlined text-[22px]">notifications</span>
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-black rounded-full h-4 w-4 flex items-center justify-center font-mono">
                                        {unreadCount > 99 ? '99+' : unreadCount}
                                    </span>
                                )}
                            </div>

                            <div onClick={() => navigate('/calendar')} className={`hidden sm:flex cursor-pointer transition-colors ${currentPath === '/calendar' ? 'text-primary-container' : 'text-text-secondary hover:text-white'}`} title="My Schedule Calendar">
                                <span className="material-symbols-outlined text-[22px]">event_available</span>
                            </div>

                            <div onClick={() => navigate('/settings')} className="hidden sm:flex cursor-pointer text-text-secondary hover:text-white transition-colors h-10 w-10 items-center justify-center rounded-lg">
                                <span className="material-symbols-outlined text-[22px]">settings</span>
                            </div>

                            <button
                                type="button"
                                data-testid="mobile-header-logout-btn"
                                onClick={handleLogoutClick}
                                title="Log out"
                                aria-label="Log out"
                                className="md:hidden flex h-10 w-10 items-center justify-center rounded-lg text-text-secondary hover:text-rose-400 transition-colors cursor-pointer bg-transparent border-none"
                            >
                                <span className="material-symbols-outlined text-[22px]">logout</span>
                            </button>
                        </div>
                    )}
                </div>
            </header>

            {/* 🖼️ Main Content Viewport */}
            <main className={`md:ml-72 min-h-screen flex-1 ${currentPath.startsWith('/messages') ? 'pt-16 md:pt-20 pb-2 md:pb-6 px-1 sm:px-4 md:px-6' : 'pt-20 pb-24 md:pb-8 px-4 sm:px-6'}`}>
                {/* Render nested child view routes dynamically via React Router v7 */}
                <Outlet />
            </main>

            {/* 📱 Mobile Bottom Navigation Menu */}
            {!currentPath.startsWith('/messages') && (
                <nav className="fixed bottom-0 w-full bg-surface/90 backdrop-blur-xl border-t border-white/5 md:hidden z-40 flex justify-around items-center h-16">
                <Link
                    to="/home"
                    className={`flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 ${currentPath === '/home' ? 'text-primary-container font-bold' : 'text-text-secondary'}`}
                >
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: currentPath === '/home' ? "'FILL' 1" : "'FILL' 0" }}>home</span>
                    <span className="text-[14px]">Home</span>
                </Link>
                <Link
                    to="/explore"
                    className={`flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 ${currentPath === '/explore' ? 'text-primary-container font-bold' : 'text-text-secondary'}`}
                >
                    <span className="material-symbols-outlined">explore</span>
                    <span className="text-[14px]">Explore</span>
                </Link>

                {/* Floating Post Trigger */}
                <button
                    onClick={handleVoiceInClick}
                    className="w-14 h-14 bg-primary-container rounded-2xl flex items-center justify-center -mt-8 shadow-2xl shadow-primary-container/40 border-4 border-surface active:scale-90 transition-transform"
                >
                    <span className="material-symbols-outlined text-white text-[28px]">add</span>
                    <span className="sr-only">Compose</span>
                </button>

                <Link
                    to="/communities"
                    className={`flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 ${currentPath === '/communities' ? 'text-primary-container font-bold' : 'text-text-secondary'}`}
                >
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: currentPath === '/communities' ? "'FILL' 1" : "'FILL' 0" }}>groups</span>
                    <span className="text-[14px]">Circles</span>
                </Link>
                <Link
                    to="/organize"
                    className={`flex min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 ${currentPath === '/organize' ? 'text-primary-container font-bold' : 'text-text-secondary'}`}
                >
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: currentPath === '/organize' ? "'FILL' 1" : "'FILL' 0" }}>campaign</span>
                    <span className="text-[14px]">Organize</span>
                </Link>
            </nav>
            )}

            {/* 📝 Floating Create Post Dialog */}
            {isCreateOpen && (
                <CreatePostModal open={isCreateOpen} onOpenChange={setIsCreateOpen} />
            )}

            {/* 🔒 Unauthenticated Log in Prompt Modal */}
            {isLoginPromptOpen && (
                <Dialog open={isLoginPromptOpen} onOpenChange={setIsLoginPromptOpen}>
                    <DialogContent className="max-w-[420px] dark:bg-transparent bg-[#141414] backdrop-blur-xl text-white border border-white/10 rounded-2xl p-6 shadow-2xl">
                        <DialogHeader className="border-b border-white/10 pb-4 p-0 bg-transparent flex flex-row items-center justify-between">
                            <DialogTitle className="text-xl font-extrabold text-text-primary flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary-container text-2xl">lock</span>
                                Log in
                            </DialogTitle>
                            <DialogClose />
                        </DialogHeader>
                        <div className="py-4 space-y-3">
                            <p className="text-text-secondary text-xl leading-relaxed font-bold">
                                Please log in to broadcast a post.
                            </p>
                        </div>
                        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2 border-t-0 p-0">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsLoginPromptOpen(false);
                                    navigate('/login');
                                }}
                                className="w-full py-3 bg-primary-container hover:bg-primary-container/90 text-white font-bold rounded-xl shadow-lg transition-all cursor-pointer text-sm uppercase tracking-wider border-none"
                            >
                                Log in
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsLoginPromptOpen(false)}
                                className="w-full py-3 bg-surface-container-high hover:bg-white/10 text-text-secondary hover:text-text-primary font-bold rounded-xl transition-all cursor-pointer text-sm border border-white/10"
                            >
                                Cancel
                            </button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}

            {/* ⚡ Real-time Jury Duty Notification Modal Overlay */}
            {/* juryAlert && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
                    <div className="border border-rose-500 bg-surface-container max-w-md w-full p-8 font-mono text-text-primary text-center glass-card shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                        <div className="w-14 h-14 rounded-full border-2 border-rose-500 text-rose-500 text-2xl flex items-center justify-center mx-auto mb-4 bg-rose-500/10">
                            ⚡
                        </div>
                        <div className="text-rose-500 text-lg font-bold tracking-wider mb-2 uppercase">JURY DUTY SUMMONS</div>
                        <h3 className="text-xl font-black mb-4 uppercase text-text-primary">BLIND AUDIT ASSIGNED</h3>
                        <p className="text-md text-text-secondary leading-relaxed mb-6 font-sans">
                            You have been selected at random for a blind peer review jury to verify an Activist account application.
                            Your vote is completely anonymous and key to securing our platform integrity.
                        </p>
                        <div className="flex flex-col gap-2">
                            <button
                                onClick={() => {
                                    const appId = juryAlert.application_id || '201';
                                    setJuryAlert(null); // Clear the active alert in the UI store slice
                                    navigate(`/verify/jury/${appId}`);
                                }}
                                className="w-full p-3 font-bold text-md bg-rose-600 hover:bg-rose-500 text-white uppercase tracking-wider transition-all cursor-pointer"
                            >
                                ENTER BALLOT BOOTH
                            </button>
                            <button
                                onClick={() => setJuryAlert(null)}
                                className="w-full p-3 font-bold text-md border border-white/5 hover:border-white/10 text-text-secondary hover:text-text-primary uppercase transition-colors cursor-pointer bg-surface-container-high"
                            >
                                ABSTAIN / DISMISS
                            </button>
                        </div>
                    </div>
                </div>
            ) */}
            {/* 🍞 Real-Time Floating Popup Toast Alerts Wrapper */}
            {latestNotification && (
                <div className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-[9999] bg-white dark:bg-[#141414] border border-black/10 dark:border-white/10 p-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-4 max-w-sm text-left">
                    <img
                        src={latestNotification.actor_avatar || latestNotification.user?.avatar || "https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png"}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                        alt="Actor avatar"
                        onError={(e) => { e.target.src = 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png'; }}
                    />
                    <div className="flex-1 min-w-0">
                        <p className="text-xs text-text-primary dark:text-white font-bold leading-tight truncate">
                            @{latestNotification.actor_name || latestNotification.user?.name || "Someone"} sent a pulse alert!
                        </p>
                        <p className="text-[11px] text-text-secondary truncate italic mt-0.5">
                            {latestNotification.preview || latestNotification.message || latestNotification.description || "Interacted with your profile"}
                        </p>
                    </div>
                    <button
                        onClick={() => setLatestNotification(null)}
                        className="text-text-secondary hover:text-text-primary cursor-pointer border-none bg-transparent outline-none p-1 text-sm"
                        title="Dismiss notification"
                    >
                        ✕
                    </button>
                </div>
            )}

            {/* 💬 Global Direct Message Slide-Over Drawer */}
            <DirectMessageDrawer />
        </div>
    );
};
