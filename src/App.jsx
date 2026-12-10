import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Toaster } from 'sonner';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/posts/HomePage';
import { CommunitiesPage } from './pages/posts/CommunitiesPage';
import { OrganizePage } from './pages/actions/OrganizePage';
import { CreateActionPage } from './pages/actions/CreateActionPage';
import { EditActionPage } from './pages/actions/EditActionPage';
import { ActionDetailsPage } from './pages/actions/ActionDetailsPage';
import { PostDetailsPage } from './pages/posts/PostDetailsPage';
import { EventsPage } from './pages/events/EventsPage';
import { CreateEventPage } from './pages/events/CreateEventPage';
import { EditEventPage } from './pages/events/EditEventPage';
import { EventDetailsPage } from './pages/events/EventDetailsPage';
import { CalendarPage } from './pages/CalendarPage';
import { LocalBusinessesPage } from './pages/businesses/LocalBusinessesPage';
import { BusinessDetailsPage } from './pages/businesses/BusinessDetailsPage';
import { EditBusinessPage } from './pages/businesses/EditBusinessPage';
import { PostBusinessPage } from './pages/businesses/PostBusinessPage';
import { PostBusinessProposalPage } from './pages/businesses/PostBusinessProposalPage';
import { ClassifiedsDirectoryPage } from './pages/ClassifiedsDirectoryPage';
import { PollsPage } from './pages/posts/PollsPage';
import { CreatePollPage } from './pages/posts/CreatePollPage';
import { BusinessProposalDetailsPage } from './pages/businesses/BusinessProposalDetailsPage';
import { EditBusinessProposalPage } from './pages/businesses/EditBusinessProposalPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import InvitationsList from './pages/settings/InvitationsList';
import SettingsDashboard from './features/settings/SettingsDashboard';
import { CreateOrganization } from './pages/settings/CreateOrganization';
import { MutesPage } from './pages/MutesPage';
import { BlocksPage } from './pages/BlocksPage';
import { FiltersPage } from './pages/FiltersPage';
import { BookmarksPage } from './pages/bookmarks/BookmarksPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { SuggestionsPage } from './pages/SuggestionsPage';
import { HashtagTimelinePage } from './pages/HashtagTimelinePage';
import { HashtagFeedPage } from './pages/HashtagFeedPage';
import { TrendingPage } from './pages/TrendingPage';
import { ExplorePage } from './pages/ExplorePage';
import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPassword } from './pages/ForgotPassword';
import { SignupPage } from './pages/auth/SignupPage';
import { UserProfilePage } from './pages/profile/UserProfilePage';
import { AccountLikesPage } from './pages/AccountLikesPage';
import { AccountGalleryPage } from './pages/AccountGalleryPage';
import { NetworkPage } from './pages/NetworkPage';
import { FollowedTagsPage } from './pages/FollowedTagsPage';
import RootAdminDashboard from './pages/admin/RootAdminDashboard';
import ModerationDashboard from './pages/admin/ModerationDashboard';
import InfrastructurePage from './pages/admin/InfrastructurePage';
import UnifiedOnboardingOrchestrator from './pages/UnifiedOnboardingOrchestrator';
import CitizenVerificationDashboard from './pages/CitizenVerificationDashboard';
import ActivistJuryPortal from './components/ActivistJuryPortal';
import UnifiedAdminDashboard from './pages/admin/UnifiedAdminDashboard';
import AdminVideoDashboard from './pages/admin/AdminVideoDashboard';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import ProfilePageDemo from './pages/profile/ProfilePageDemo';
import ScholarDisputePage from './pages/ScholarDisputePage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { ContactPage } from './pages/ContactPage';

// 🗳️ Grassroots Campaign Engine Matrix Workspace Pages
import { CandidacyApplicationPage } from './pages/campaigns/CandidacyApplicationPage';
import { CampaignRegistryPage } from './pages/campaigns/CampaignRegistryPage';
import { CandidateStudioPage } from './pages/campaigns/CandidateStudioPage';
import { AssemblyHallPage } from './pages/campaigns/AssemblyHallPage';
import { EndorsementHubPage } from './pages/campaigns/EndorsementHubPage';
import { LocalOfficeDirectoryPage } from './pages/campaigns/LocalOfficeDirectoryPage';
import { CivicAssemblyHubPage } from './pages/campaigns/CivicAssemblyHubPage';
import { DeadlineManagerPage } from './pages/campaigns/DeadlineManagerPage';

import CandidacyReviewPanel from './pages/admin/CandidacyReviewPanel';

// Guard & Layout Wrappers
import { PublicOnlyRoute } from './components/PublicOnlyRoute';
import { ProtectedRoute } from './components/ProtectedRoute';
import { MainLayout } from './components/Mainlayout';
import { ProfilePage } from './pages/profile/ProfilePage';
import { ProfileEditPage } from './pages/profile/ProfileEditPage';
import { AlertProvider } from './context/AlertContext';
import { PhoenixSocketProvider } from './context/PhoenixSocketContext';

import { useAuthStore } from './store/auth/useAuthStore';
import { KollectiveSpinner } from './components/ui/KollectiveSpinner';
import { TopProgressBar } from './components/ui/TopProgressBar';
import { ScrollManager } from './components/ScrollManager';
import queryClient from './api/queryClient';
import { VoiceAlertToast } from './components/VoiceAlertToast';

import MessagesPage from './pages/messages/MessagesPage';
import GroupsDirectoryPage from './pages/messages/GroupsDirectoryPage';

export default function App() {
  // ⚡ ATOMIC OBSERVATION: Tracks initialization states cleanly
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const isLoggingIn = useAuthStore((state) => state.isLoggingIn);
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut);

  // 🛡️ Failsafe: Ensure store hydration flag is unlocked even if onRehydrateStorage fired early
  React.useEffect(() => {
    if (!useAuthStore.getState().isHydrated) {
      useAuthStore.setState({ isHydrated: true });
    }
  }, []);

  // 🏗️ Atomic Render Gate: Only open doors after hydration truth
  // Show a global splash screen while checking localStorage, preventing UI flashing
  if (!isHydrated) {
    return (
      <QueryClientProvider client={queryClient}>
        <KollectiveSpinner variant="fullscreen" size="lg" text="Initializing Kollective Node..." />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <PhoenixSocketProvider>
        <AlertProvider>
          {isLoggingIn && <KollectiveSpinner variant="fullscreen" size="lg" text="Authenticating Credentials..." />}
          {isLoggingOut && <KollectiveSpinner variant="fullscreen" size="lg" text="Securing Session & Logging Out..." />}
          <BrowserRouter>
            <TopProgressBar />
            <ScrollManager />
            <Routes>
              {/* 🌍 1. PUBLIC ROUTES (No Auth Required) */}
              <Route element={<PublicOnlyRoute />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/create-account" element={<SignupPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset_password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ForgotPassword />} />
              </Route>

              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/contact" element={<ContactPage />} />

              {/* 🔒 2. PRIVATE APPS (Auth Verified Layout Group) */}
              <Route element={<ProtectedRoute />}>
                <Route element={<MainLayout />}>
                  {/* App Dashboard Pages */}
                  <Route path="/home" element={<HomePage />} />
                  <Route path="/timeline" element={<HomePage />} />
                  <Route path="/communities" element={<CommunitiesPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/messages/:conversationId" element={<MessagesPage />} />
                  <Route path="/chats/groups" element={<GroupsDirectoryPage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/bookmarks" element={<BookmarksPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/suggestions" element={<SuggestionsPage />} />
                  <Route path="/post/:id" element={<PostDetailsPage />} />
                  <Route path="/posts/:id" element={<PostDetailsPage />} />
                  <Route path="/tags/:id" element={<HashtagTimelinePage />} />
                  <Route path="/tags/:tag" element={<HashtagTimelinePage />} />
                  <Route path="/timelines/tag/:tag" element={<HashtagTimelinePage />} />
                  <Route path="/hashtag/:tag" element={<HashtagFeedPage />} />
                  <Route path="/trending" element={<TrendingPage />} />

                  {/* Events Flow */}
                  <Route path="/events" element={<EventsPage />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/schedule" element={<Navigate to="/calendar" replace />} />
                  <Route path="/my-schedule" element={<Navigate to="/calendar" replace />} />
                  <Route path="/events/new" element={<Navigate to="/events/create" replace />} />
                  <Route path="/events/create" element={<CreateEventPage />} />
                  <Route path="/events/:id/edit" element={<EditEventPage />} />
                  <Route path="/events/:id" element={<EventDetailsPage />} />

                  {/* Local Businesses Routes */}
                  <Route path="/businesses" element={<LocalBusinessesPage />} />
                  <Route path="/businesses/new" element={<Navigate to="/businesses/register" replace />} />
                  <Route path="/businesses/register" element={<PostBusinessPage />} />
                  <Route path="/businesses/propose" element={<PostBusinessProposalPage />} />
                  <Route path="/businesses/proposals" element={<Navigate to="/businesses" replace />} />
                  <Route path="/businesses/:id/edit" element={<EditBusinessPage />} />
                  <Route path="/businesses/:id" element={<BusinessDetailsPage />} />
                  <Route path="/proposals/:id" element={<BusinessProposalDetailsPage />} />
                  <Route path="/proposals/:id/edit" element={<EditBusinessProposalPage />} />
                  <Route path="/businesses/proposals/:id/edit" element={<EditBusinessProposalPage />} />
                  <Route path="/classifieds" element={<ClassifiedsDirectoryPage />} />

                  {/* Polls Routes */}
                  <Route path="/polls" element={<PollsPage />} />
                  <Route path="/polls/create" element={<CreatePollPage />} />

                  {/* Organize Flow */}
                  <Route path="/organize" element={<OrganizePage />} />
                  <Route path="/organize/create" element={<CreateActionPage />} />
                  <Route path="/organize/:id/edit" element={<EditActionPage />} />
                  <Route path="/organize/:id" element={<ActionDetailsPage />} />

                  {/* Account Management */}
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/organizations/new" element={<CreateOrganization />} />
                  <Route path="/settings/invitations" element={<InvitationsList />} />
                  <Route path="/settings/organization" element={<SettingsDashboard />} />
                  <Route path="/settings/profile" element={<Navigate to="/settings?tab=profile" replace />} />
                  <Route path="/settings/mutes" element={<MutesPage />} />
                  <Route path="/settings/blocks" element={<BlocksPage />} />
                  <Route path="/settings/filters" element={<FiltersPage />} />

                  {/* 👤 Profile Ecosystem Directory */}
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/@:username" element={<ProfilePage />} />
                  <Route path="/profile/:username" element={<UserProfilePage />} />
                  <Route path="/organizations/:username" element={<UserProfilePage />} />

                  <Route path="/profile-demo" element={<ProfilePageDemo />} />
                  <Route path="/@:username/likes" element={<AccountLikesPage />} />
                  <Route path="/@:username/media" element={<AccountGalleryPage />} />
                  <Route path="/accounts/:id/network" element={<NetworkPage />} />
                  <Route path="/followed-tags" element={<FollowedTagsPage />} />
                  <Route path="/profile/edit" element={<ProfileEditPage />} />

                  {/* ========================================================================= */}
                  {/* 🗳️ CIVIC CAMPAIGN CORE PIPELINE SYSTEM ROUTES */}
                  {/* ========================================================================= */}

                  {/* A. Dynamic Local Municipal Office Grids Switchboard */}
                  <Route path="/campaigns/local" element={<CivicAssemblyHubPage />} />
                  <Route path="/campaigns/local2" element={<LocalOfficeDirectoryPage />} />

                  {/* <Route path="/campaigns/civic-assembly-hub" element={<CivicAssemblyHubPage />} /> */}

                  {/* B. Assembly Hall (Volunteer Shift Logistcs Registries) */}
                  <Route path="/campaigns/debates" element={<AssemblyHallPage />} />

                  {/* C. Endorsement Hub (Spotlight Consensus Vetted Nominees) */}
                  <Route path="/campaigns/consensus" element={<EndorsementHubPage />} />

                  {/* D. Application for Office */}
                  <Route path="/campaigns/apply" element={<CandidacyApplicationPage />} />

                  {/* E. Candidate Studio Dashboard (Upload Pitches/Manifestos) */}
                  <Route path="/campaigns/studio" element={<CandidateStudioPage />} />

                  {/* F. Browse Video Pitches & Declarations per District */}
                  <Route path="/campaigns/registry/:country/:districtId" element={<CampaignRegistryPage />} />

                  {/* 🛠️ SPECIALIZED HIGH-LEVEL SECURITY PERMISSION PATHS */}
                  {/* Restricts data modifications to explicitly vetted profile metrics [A] */}
                  <Route element={<ProtectedRoute allowedRoles={['admin', 'moderator']} />}>

                    {/* Server-wide Administration & Governance Control Deck */}
                    <Route path="/kollective/admin" element={<AdminDashboardPage />} />

                    {/* Admin & Moderation Dashboards */}
                    <Route path="/admin/root" element={<RootAdminDashboard />} />
                    <Route path="/admin/moderation" element={<ModerationDashboard />} />
                    <Route path="/admin/appeals" element={<ModerationDashboard initialTab="appeals" />} />
                    <Route path="/kollective/admin/appeals" element={<ModerationDashboard initialTab="appeals" />} />
                    <Route path="/admin/infrastructure" element={<InfrastructurePage />} />
                    <Route path="/kollective/admin/infrastructure" element={<InfrastructurePage />} />

                    <Route path="/kollective/admin/candidacy" element={<CandidacyReviewPanel />} />

                    {/* Crowdsourced Election Deadlines Input Panel */}
                    <Route path="/campaigns/ledger-desk" element={<DeadlineManagerPage />} />

                  </Route>

                  {/* Dashboard where admin verifies accounts like activists, scholars, journalists, etc. need more work, will fix later */}
                  <Route path="/admin/unified" element={<UnifiedAdminDashboard />} />
                  {/* Dashboard where admins verify user's ID via video call, need more work, will fix later */}
                  <Route path="/admin/video" element={<AdminVideoDashboard />} />

                  {/* Verification & Onboarding Flows */}
                  <Route path="/verify" element={<UnifiedOnboardingOrchestrator />} />
                  <Route path="/verify/citizen" element={<CitizenVerificationDashboard />} />
                  <Route path="/verify/jury/:applicationId" element={<ActivistJuryPortal />} />
                  <Route path="/verify/dispute" element={<ScholarDisputePage />} />

                </Route>
              </Route>

              {/* 🛑 3. FALLBACK CATCH-ALL */}
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          </BrowserRouter>
        </AlertProvider>
      </PhoenixSocketProvider>

      {/* Global Toast Notifications Container */}
      <Toaster position="top-right" richColors />
      <VoiceAlertToast />

      {/* TanStack Query Devtools (hidden in production by default)*/}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
    </QueryClientProvider>
  );
}
