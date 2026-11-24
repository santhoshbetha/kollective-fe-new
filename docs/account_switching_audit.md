# Account Switching & Actor Context Implementation Audit

**Date of Audit:** October 26, 2026  
**Auditor:** Antigravity Autonomous Security & Architecture Review  
**Repository:** `Kollective` (Elixir/Phoenix Backend + React SPA Frontend)  
**Status:** Complete Audit Report — Post-Implementation Architectural Re-Verification  

---

## Executive Summary

This document provides a comprehensive, end-to-end security and architectural audit of the account-switching and actor-context subsystem in Kollective. The platform allows human users to switch between their **Personal Profile** and approved **Organization Profiles** (such as labor unions, mutual aid funds, tenant advocacy coalitions, or community groups).

Following recent architectural enhancements, this updated audit re-verifies active code paths across state storage, cross-layer authentication tokens, twelve business operation surfaces, backend pipeline role enforcements, and four explicit business logic requirements.

### Audit Summary: Resolution of Architectural Gaps
- **Gap 1 (Event Attendance Restrictions):** **RESOLVED (Fully Enforced)**. Backed by [`KollectiveWeb.Plugs.RequirePersonalAccount`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_personal_account.ex) and controller plugs returning `403 Forbidden` on unauthorized event/action attendance attempts, combined with frontend button disabling, informative tooltips, and lock icons.
- **Gap 2 (Module Visibility Constraints):** **RESOLVED (Fully Enforced)**. Backed by [`RequirePersonalAccount`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_personal_account.ex) on `BusinessController.create/2` and `create_proposal/2`, complete sidebar navigation suppression for organizations in [`Mainlayout.jsx`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/components/Mainlayout.jsx), locked warning banners, and button disabling in [`LocalBusinessesPage.jsx`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/businesses/LocalBusinessesPage.jsx).
- **Gap 3 (Notification Isolation):** **RESOLVED (Fully Enforced)**. Backed by the `organization_id` foreign key column in [`notification.ex`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notification.ex), context-scoped query isolation in [`notifications.ex`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notifications.ex), active account scoping in [`notification_controller.ex`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/notifications/notification_controller.ex), and context-aware dispatches for likes, replies, and boosts in [`posts.ex`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/posts.ex).
- **Gap 4 (Unified Session Global Logout):** **RESOLVED (Fully Enforced)**. Backed by client-side HTTP calls to `DELETE /api/users/logout` in [`useLogout.js`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useLogout.js) and [`useAuthStore.jsx`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useAuthStore.jsx), coupled with server-side revocation of all personal and organization-scoped tokens via [`Accounts.revoke_user_session_tokens/1`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L420-L427) in [`SessionController.delete/2`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/session_controller.ex#L104-L123).

---

## Section 1: Actor Context & State Storage Architecture

### 1.1 Actor Context Identification & Storage Mechanisms

The application utilizes a **database-backed binary session store with client-side token persistence**:

1. **Database Session Persistence (`users_tokens`)**:
   - Authentication does **not** rely on stateless JWT tokens or HTTP session cookies.
   - All sessions are tracked via the PostgreSQL table `users_tokens`, mapped by schema [`Kollective.Accounts.UserToken`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_token.ex#L16-L24).
   - Each token record contains:
     - `token`: SHA-256 binary hash (`:binary`) of a 32-byte cryptographically secure random token ([`user_token.ex:L17, L140`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_token.ex#L17-L140)).
     - `context`: String column designating the token scope. Personal sessions use `"session"` ([`user_token.ex:L18, L52`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_token.ex#L18-L52), [`accounts.ex:L374`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L374)), whereas organization-scoped sessions use `"session:org:#{org_id}"` ([`accounts.ex:L403`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L403)).
     - `user_id`: ULID foreign key referencing the underlying human user in the `users` table ([`user_token.ex:L21`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_token.ex#L21)).
     - `authenticated_at`: UTC timestamp recording when the login or token generation occurred ([`user_token.ex:L20`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_token.ex#L20)).
     - `inserted_at`: Insertion timestamp validated against `@session_validity_in_days 14` ([`user_token.ex:L14, L148`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_token.ex#L14-L148)).

2. **Client-Side State Storage & Rehydration**:
   - The React frontend stores the Base64-encoded raw token and authenticated profile in `localStorage` under keys `auth_token`, `user_token`, `socket_token`, and `auth_user` ([`useLoginMutation.js:L33-L37`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useLoginMutation.js#L33-L37)).
   - Global client state is managed via Zustand with Immer and persistent storage middleware in [`useAuthStore.jsx`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useAuthStore.jsx#L2-L5).
   - In [`useAuthStore.jsx:L12-L26, L78-L83`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useAuthStore.jsx#L12-L83), the active profile is tracked in state via:
     - `state.user`: Full authenticated personal user profile.
     - `state.token`: Active Base64 session token.
     - `state.activeAccount`: Normalized active identity object containing `id`, `type` (`"personal"` vs `"organization"`), `name`, `username`, `handle`, `avatar`, and `role`.
     - `state.permissions`: Array of permission strings for the active role (e.g., `["posts:write", "profile:manage"]`).

3. **HTTP Header Transmission**:
   - On every outbound API request via [`apiFetch`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/api/apiClient.js#L46-L52), the client attaches:
     - `Authorization: Bearer <token>`: Carries the Base64 session token.
     - `X-Active-Account-Id`: Carries `activeAccount?.id` (either the personal `user.id` or the active `org.id`).
     - `X-Workspace-Context-ID`: Attached when `activeAccount?.type === 'organization'`.

### 1.2 Profile Switching Lifecycle (Session Rotation)

Profile switching is executed via the dedicated endpoint `POST /api/v1/session/switch_profile`:

1. **Frontend Initiation**:
   - Triggered by [`useSwitchAccount`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useSwitchAccount.js#L18-L37) when a user selects an identity in [`AccountSwitcher.jsx:L64-L84`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/components/accounts/AccountSwitcher.jsx#L64-L84).
   - Sends payload `{"organization_id": targetAccountId}` or `{"organization_id": "personal"}` to switch back to personal.
2. **Backend Validation & Rotation (`SessionController.switch_profile`)**:
   - Location: [`session_controller.ex:L164-L242`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/session_controller.ex#L164-L242).
   - **Switching to Personal Profile** ([`session_controller.ex:L175-L200`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/session_controller.ex#L175-L200)):
     - Revokes prior session tokens via [`Accounts.revoke_user_session_tokens(user)`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L420-L427).
     - Generates a new personal token with `context: "session"` via [`Accounts.generate_user_session_token(user)`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L360-L382).
     - Returns `{token, user: user_data, active_account}`.
   - **Switching to Organization Profile** ([`session_controller.ex:L201-L238`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/session_controller.ex#L201-L238)):
     - Validates active membership via [`Accounts.get_active_membership(user.id, target_id)`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L1291).
     - If membership is absent or unapproved, responds with `403 Forbidden` ([`session_controller.ex:L204-L211`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/session_controller.ex#L204-L211)).
     - If approved, revokes prior session tokens and generates an organization-scoped session token with `context: "session:org:#{org.id}"` via [`Accounts.generate_organization_session_token(user, org.id)`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L392-L415).
     - Returns `{token, user: user_data, organization: org_data, active_account}`.
3. **Session Rehydration in Plug Pipeline**:
   - Location: [`KollectiveWeb.Plugs.APIAuth`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/api_auth.ex#L23-L134).
   - In [`api_auth.ex:L23-L49`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/api_auth.ex#L23-L49), reads the Bearer token and assigns `conn.assigns[:current_user]` and `conn.assigns[:session_token_context]`.
   - In [`api_auth.ex:L67-L134`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/api_auth.ex#L67-L134), resolves the account context:
     - Extracts `token_org_id` from `"session:org:" <> org_id`.
     - Validates approved membership in `organization_memberships`.
     - Assigns `conn.assigns[:current_organization]`, `conn.assigns[:current_org_id]`, `conn.assigns[:active_account_id]`, `conn.assigns[:account_type]`, and `conn.assigns[:permissions]`.

---

## Section 2: Actor Consumption Surface Map

The following matrix details how active identity is evaluated across all twelve platform surfaces.

| Surface # | Surface Name | Controller / Context File & Lines | Evaluation Logic & Active Actor Behavior | Attributed Database Column & Schema Association |
|---|---|---|---|---|
| **1** | **Feeds** | [`feed_controller.ex:L8-L39`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/posts/feed_controller.ex#L8-L39)<br>[`posts.ex:L1208-L1240`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/posts.ex#L1208-L1240) | Feed retrieval (`home` and `feed`) queries posts for the human user. `Posts.list_home_feed(user)` pools `Accounts.get_following_ids(user.id) ++ Accounts.get_followed_org_ids(user.id) ++ [user.id]`. Timelines are always generated from the human `user.id` perspective. | `posts.user_id` (`belongs_to :author, User`)<br>`posts.organization_id` (`belongs_to :organization, User`) |
| **2** | **Follows** | [`relationship_controller.ex:L37-L82`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/relationship_controller.ex#L37-L82)<br>[`user_relationship.ex:L16-L23`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_relationship.ex#L16-L23) | `RelationshipController.toggle/2` binds `user = conn.assigns.current_user` and invokes `Users.toggle_relationship(user, target_user_id, type)`. Follow/unfollow actions are strictly attributed to the personal `user.id`. Organizations cannot follow accounts as an entity. | `user_relationships.source_id` (`belongs_to :source, User`)<br>`user_relationships.target_id` (`belongs_to :target, User`) |
| **3** | **Likes & Reblogs** | [`post_controller.ex:L479-L555`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/posts/post_controller.ex#L479-L555)<br>[`like.ex:L5-L9`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/like.ex#L5-L9)<br>[`posts.ex:L2168-L2195, L2538-L2565`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/posts.ex#L2168-L2565) | Likes and Reblogs are attributed to `user = conn.assigns.current_user`. `handle_like` calls `Posts.toggle_like(user.id, post_id)` writing to `likes`. `handle_reblog` calls `Posts.reblog_post(user.id, post_id)` creating a post row with `reblog_of_id`. Notification dispatch routes to `post.organization_id` if present. | **Likes:** `likes.user_id` (`belongs_to :user, User`)<br>**Reblogs:** `posts.user_id` (`user.id`), with `posts.organization_id = nil` |
| **4** | **Bookmarks** | [`bookmark_controller.ex:L10-L56`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/posts/bookmark_controller.ex#L10-L56)<br>[`post_bookmark.ex:L6-L11`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/post_bookmark.ex#L6-L11) | `BookmarkController.index` and `toggle` operate solely on `conn.assigns.current_user`. Bookmarked post queries (`Posts.list_bookmarked_posts(user, params)`) isolate records strictly by `user_id`. Organizations have no isolated bookmark store. | `post_bookmarks.user_id` (`belongs_to :user, User`)<br>`post_bookmarks.post_id` (`belongs_to :post, Post`) |
| **5** | **Events** | [`event_controller.ex:L203-L294`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/event_controller.ex#L203-L294)<br>[`event_participant_controller.ex:L9, L12-L70, L157-L180`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/event_participant_controller.ex#L9-L180)<br>[`participant.ex:L5-L14`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/events/participant.ex#L5-L14) | Event creation allows attaching `organization_id` ([`event.ex:L33-L36`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/events/event.ex#L33-L36)). **Event attendance is strictly gated**: `EventParticipantController` enforces `plug RequirePersonalAccount when action in [:join, :rsvp]` and checks `RequirePersonalAccount.is_organization_actor?(conn)`, returning `403 Forbidden` for organization tokens. | **Event:** `events.created_by` (`user.id`), `events.organization_id`<br>**Attendance:** `event_participants.user_id` (`belongs_to :user, User`) |
| **6** | **Polls** | [`poll_controller.ex:L33-L125`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/posts/poll_controller.ex#L33-L125)<br>[`poll.ex:L14-L30`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/polls/poll.ex#L14-L30)<br>[`poll_vote.ex:L5-L11`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/polls/poll_vote.ex#L5-L11) | Poll creation inherits from parent `Post` (`belongs_to :post, Post`). Voting (`PollController.vote/2`) reads `user_id = conn.assigns.current_user.id` and writes to `poll_votes`. Organizations cannot vote as an entity; votes are permanently tied to `user.id`. | `poll_votes.user_id` (`belongs_to :user, User`)<br>`poll_votes.poll_id` (`belongs_to :poll, Poll`)<br>`poll_votes.option_id` (`belongs_to :option, PollOption`) |
| **7** | **Proposals** | [`business_controller.ex:L11, L46-L75`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/businesses/business_controller.ex#L11-L75)<br>[`business.ex:L47-L109`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/businesses/business.ex#L47-L109) | Community proposals are stored in `businesses` where `type = "proposals"`. Proposal creation is **strictly restricted to personal profiles**: `BusinessController` enforces `plug RequirePersonalAccount when action in [:create, :create_proposal]` and halts organization actors with `403 Forbidden`. | `businesses.user_id` (`belongs_to :user, User`)<br>`businesses.type = "proposals"`<br>(Restricted to personal users) |
| **8** | **Businesses** | [`business_controller.ex:L11, L14-L43`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/businesses/business_controller.ex#L11-L43)<br>[`business.ex:L47-L109`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/businesses/business.ex#L47-L109) | Storefront directories are stored in `businesses` where `type = "existing"`. Registration is **strictly restricted to personal profiles**: `BusinessController` enforces `plug RequirePersonalAccount` on `create/2`, returning `403 Forbidden` if an organization profile attempts registration. | `businesses.user_id` (`belongs_to :user, User`)<br>`businesses.type = "existing"`<br>(Restricted to personal users) |
| **9** | **Organize Actions** | [`action_controller.ex:L11, L56-L75, L78-L147`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/action_controller.ex#L11-L147)<br>[`router.ex:L513, L642-L654`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L513-L654) | Organize actions are records in `events` with action categories (`"protest"`, `"town_hall"`, `"meeting"`, `"rally"`). Action creation allows attaching `organization_id`. Action RSVP/attendance (`rsvp/2` and `attend/2`) enforces `plug RequirePersonalAccount`, returning `403 Forbidden` for organization tokens. | `events.created_by` (`user_id`)<br>`events.organization_id` (`User` ULID)<br>`events.category` (string) |
| **10** | **Settings** | [`router.ex:L198-L208, L265-L290`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L198-L290)<br>[`organization_membership.ex:L5-L17`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/organization_membership.ex#L5-L17) | Personal settings are isolated in `users.settings` via `SettingsController`. Organization settings are segregated under `/api/v1/org-settings` and `/api/v1/org-admin`, requiring approved membership and admin/owner role in `organization_memberships`. | **Personal:** `users.settings` (JSONB)<br>**Org Memberships:** `organization_memberships.user_id`, `organization_memberships.organization_id`, `role`, `status` |
| **11** | **Notifications** | [`notification_controller.ex:L9-L57`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/notifications/notification_controller.ex#L9-L57)<br>[`notification.ex:L25-L65`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notification.ex#L25-L65)<br>[`notifications.ex:L261-L294`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notifications.ex#L261-L294) | Segregated notifications: schema contains concrete `organization_id` column. `NotificationController` queries pass `opts` scoped to either personal (`organization_id: nil`) or organization (`organization_id: org_id`). Personal inboxes never bleed organization alerts. | `notifications.user_id` (`belongs_to :user, User`)<br>`notifications.organization_id` (`belongs_to :organization, User`)<br>`notifications.actor_id` (`belongs_to :actor, User`) |
| **12** | **Attribution Layer** | *Refer to detailed subsection 2.1 below* | Comprehensive schema attribution matrix mapping author identity write destinations across all tables. | *Detailed below* |

---

### 2.1 Comprehensive Database Attribution Layer Analysis

The database does **not** employ a polymorphic `actor_id` / `actor_type` pattern. Instead, attribution is stored via concrete foreign keys to the `users` table:

1. **`posts` table** ([`post.ex:L17-L24`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/post.ex#L17-L24)):
   - `user_id`: ULID foreign key referencing `users.id` (authoring human member).
   - `organization_id`: ULID foreign key referencing `users.id` where `type = :organization`.
2. **`user_relationships` table** ([`user_relationship.ex:L16-L23`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/user_relationship.ex#L16-L23)):
   - `source_id`: ULID foreign key referencing `users.id` (initiator).
   - `target_id`: ULID foreign key referencing `users.id` (target).
3. **`likes` table** ([`like.ex:L5-L9`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/like.ex#L5-L9)):
   - `user_id`: ULID foreign key referencing `users.id`.
   - `post_id`: ULID foreign key referencing `posts.id`.
4. **`post_bookmarks` table** ([`post_bookmark.ex:L6-L11`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/post_bookmark.ex#L6-L11)):
   - `user_id`: ULID foreign key referencing `users.id`.
   - `post_id`: ULID foreign key referencing `posts.id`.
5. **`events` table** ([`event.ex:L12-L36`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/events/event.ex#L12-L36)):
   - `created_by`: ULID foreign key referencing `users.id`.
   - `organization_id`: ULID foreign key referencing `users.id`.
6. **`event_participants` table** ([`participant.ex:L5-L14`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/events/participant.ex#L5-L14)):
   - `user_id`: ULID foreign key referencing `users.id` (personal accounts only).
   - `event_id`: ULID foreign key referencing `events.id`.
7. **`polls` table** ([`poll.ex:L14-L30`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/polls/poll.ex#L14-L30)):
   - `post_id`: ULID foreign key referencing `posts.id`. (Inherits post author attribution).
8. **`poll_votes` table** ([`poll_vote.ex:L5-L11`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/polls/poll_vote.ex#L5-L11)):
   - `user_id`: ULID foreign key referencing `users.id`.
   - `poll_id`: ULID foreign key referencing `polls.id`.
   - `option_id`: ULID foreign key referencing `poll_options.id`.
9. **`businesses` table** ([`business.ex:L47-L109`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/businesses/business.ex#L47-L109)):
   - `user_id`: ULID foreign key referencing `users.id` (operator/creator, personal accounts only).
   - `type`: String column distinguishing `"existing"` (businesses) vs `"proposals"` (ideas).
10. **`notifications` table** ([`notification.ex:L25-L65`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notification.ex#L25-L65)):
    - `user_id`: ULID foreign key referencing `users.id` (recipient).
    - `organization_id`: ULID foreign key referencing `users.id` (recipient organization context, nullable).
    - `actor_id`: ULID foreign key referencing `users.id` (actor).
    - `target_id`: ULID polymorphic pointer.
    - `target_type`: String describing noun type (`"Post"`, `"User"`, `"Comment"`, `"Event"`).

---

## Section 3: Backend Role Enforcement Audit

### 3.1 Router Pipelines and Context Plugs

The Phoenix Router ([`router.ex`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex)) defines distinct authentication, authorization, and actor-restriction pipelines:

1. **`:api_authenticated`** ([`router.ex:L18-L25`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L18-L25)):
   - Invokes [`APIAuth`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/api_auth.ex) which authenticates the Bearer token, validates organization context (if present), and sets `conn.assigns[:current_organization]`, `conn.assigns[:current_org_id]`, and `conn.assigns[:account_type]`.
2. **`:org_context`** ([`router.ex:L32-L34`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L32-L34)):
   - Invokes [`AssignOrganization`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/assign_organization.ex#L11-L92), inspecting `x-organization-id`, `x-workspace-context-id`, `x-active-account-id`, or route params, carrying over existing `APIAuth` organization context seamlessly.
3. **`:require_org`** ([`router.ex:L37-L40`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L37-L40)):
   - Invokes [`RequireActiveOrganization`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_active_organization.ex#L1-L24), halting with `400 Bad Request` if `conn.assigns[:current_org_id]` is nil.
4. **`:require_org_admin`** ([`router.ex:L43-L46`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L43-L46)):
   - Invokes [`RequireOrgAdmin`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_org_admin.ex), halting with `403 Forbidden` if `conn.assigns[:org_role] not in [:admin, :owner]`.
5. **`:require_personal_account`** ([`router.ex:L48-L50`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L48-L50)):
   - Dedicated router pipeline invoking [`RequirePersonalAccount`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_personal_account.ex#L1-L54), halting with `403 Forbidden` if an organization actor attempts execution.
6. **`:require_admin_authenticated`** ([`router.ex:L58-L61`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L58-L61)):
   - Restricts operations to platform root admins and moderators.

### 3.2 Audit: Server-Side vs. Client-Side Enforcement

The codebase implements defense-in-depth, pairing strict server-side plug validation with client-side UI guardrails:

1. **Controller-Level Server-Side Plugs**:
   - **Event & Action Attendance**: [`EventParticipantController`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/event_participant_controller.ex#L9) and [`ActionController`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/action_controller.ex#L11) declare:
     ```elixir
     plug RequirePersonalAccount when action in [:join, :rsvp]
     plug RequirePersonalAccount when action in [:rsvp, :attend]
     ```
     and explicitly check `RequirePersonalAccount.is_organization_actor?(conn)`, returning `403 Forbidden`.
   - **Business & Proposal Creation**: [`BusinessController`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/businesses/business_controller.ex#L11) declares:
     ```elixir
     plug RequirePersonalAccount when action in [:create, :create_proposal]
     ```
     and explicitly halts with `403 Forbidden` if invoked by an organization actor.
2. **Unified Plug Header Normalization**:
   - [`AssignOrganization`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/assign_organization.ex#L25-L47) now checks `x-workspace-context-id` and `x-active-account-id` in addition to `x-organization-id`. If [`APIAuth`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/api_auth.ex#L111-L122) already resolved the organization context, `AssignOrganization` preserves `conn.assigns[:current_organization]`, `conn.assigns[:current_org_id]`, and `conn.assigns[:org_role]` without conflicts.
3. **Frontend Guardrails & Visual Feedback**:
   - In [`Mainlayout.jsx:L81, L92`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/components/Mainlayout.jsx#L81-L92), the "Local Businesses" navigation link is completely hidden when `activeAccount?.type === 'organization'`.
   - In [`LocalBusinessesPage.jsx:L232-L242, L287-L297`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/businesses/LocalBusinessesPage.jsx#L232-L297), a locked warning banner informs users that businesses and proposals are restricted to personal profiles, and the "Post Business / Post Proposal" action button is disabled with lock iconography and tooltips.
   - In [`EventDetailsPage.jsx:L355-L409`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/events/EventDetailsPage.jsx#L355-L409), [`ActionDetailsPage.jsx:L160-L204`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/actions/ActionDetailsPage.jsx#L160-L204), and [`OrganizeFeed.jsx:L108-L133`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/features/organize/OrganizeFeed.jsx#L108-L133), RSVP and Attendance buttons are disabled for organizations with `title` tooltips and text indicating personal profile requirements.

---

## Section 4: Requirement Gap Analysis

### Gap 1: Event Attendance Restrictions

| Requirement | Current State | Defect Severity | Exact File Citations |
|---|---|---|---|
| Organizations *may* create events, but must be entirely blocked from clicking "attend event" buttons. Only individual personal profiles are permitted to attend events. | **RESOLVED (Fully Enforced)**<br>1. **Backend Server-Side Guard:** Both `EventParticipantController.join/2` and `rsvp/2`, as well as `ActionController.rsvp/2` and `attend/2`, enforce `plug RequirePersonalAccount` and verify `RequirePersonalAccount.is_organization_actor?(conn)`. Any request from an organization context is rejected with `403 Forbidden` (`{"error": "forbidden", "message": "Organizations cannot attend events..."}`).<br>2. **Frontend UI State:** In `EventDetailsPage.jsx` and `ActionDetailsPage.jsx`, buttons are guarded via `isOrg = activeAccount?.type === 'organization'`. When active, `disabled={isOrg}` is set, lock icons are rendered, click handlers short-circuit, and button text displays `"Attend (Personal Only)"` / `"RSVP (Personal Only)"`. | **RESOLVED (Zero Defect)** | **Backend Plug & Controllers:**<br>• [`require_personal_account.ex:L1-L54`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_personal_account.ex#L1-L54)<br>• [`block_organization_actors.ex:L1-L10`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/block_organization_actors.ex#L1-L10)<br>• [`event_participant_controller.ex:L9, L13-L19, L158-L164`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/event_participant_controller.ex#L9-L164)<br>• [`action_controller.ex:L11, L79-L85, L145-L147`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/events/action_controller.ex#L11-L147)<br><br>**Frontend Views:**<br>• [`EventDetailsPage.jsx:L355-L409`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/events/EventDetailsPage.jsx#L355-L409)<br>• [`ActionDetailsPage.jsx:L160-L204`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/actions/ActionDetailsPage.jsx#L160-L204)<br>• [`OrganizeFeed.jsx:L108-L133`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/features/organize/OrganizeFeed.jsx#L108-L133) |

---

### Gap 2: Module Visibility Constraints

| Requirement | Current State | Defect Severity | Exact File Citations |
|---|---|---|---|
| Organizations are strictly banned from adding businesses or posting business proposals. The entire business and proposals section/pages must be entirely hidden or rejected under an organization context session. | **RESOLVED (Fully Enforced)**<br>1. **Backend Server-Side Guard:** `BusinessController.create/2` and `BusinessController.create_proposal/2` enforce `plug RequirePersonalAccount when action in [:create, :create_proposal]` and check `RequirePersonalAccount.is_organization_actor?(conn)`. Any creation request from an organization profile returns `403 Forbidden`.<br>2. **Frontend Navigation Guard:** In `Mainlayout.jsx`, the "Local Businesses" link is conditionally included using `canAccessLocalizedFeatures && !isOrganization`, hiding the navigation entry entirely for organization accounts.<br>3. **Frontend Views & Action Triggers:** In `LocalBusinessesPage.jsx`, a locked banner displays for organizations informing them that Local Businesses and Proposals are restricted to personal profiles. The `post-entity-btn` ("Post Business" / "Post Proposal") is disabled with lock iconography and tooltip. | **RESOLVED (Zero Defect)** | **Backend Plug & Controller:**<br>• [`require_personal_account.ex:L1-L54`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_personal_account.ex#L1-L54)<br>• [`business_controller.ex:L11, L14-L22, L46-L54`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/businesses/business_controller.ex#L11-L54)<br><br>**Frontend Views & Navigation:**<br>• [`Mainlayout.jsx:L81, L92`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/components/Mainlayout.jsx#L81-L92)<br>• [`LocalBusinessesPage.jsx:L56-L57, L232-L242, L287-L297`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/pages/businesses/LocalBusinessesPage.jsx#L56-L297)<br>• [`App.jsx:L158-L165`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/App.jsx#L158-L165) |

---

### Gap 3: Notification Isolation

| Requirement | Current State | Defect Severity | Exact File Citations |
|---|---|---|---|
| Notifications and activity alerts triggered by an organization's posts must remain strictly isolated inside the organization's inbox. They must never bleed into or display within the user's personal notifications dashboard view. | **RESOLVED (Fully Enforced)**<br>1. **Database Schema:** The `notifications` table includes the concrete column `organization_id`, mapped in `Kollective.Notifications.Notification` via `belongs_to :organization, User, foreign_key: :organization_id`.<br>2. **Context-Aware Dispatch:** In `Posts.notify_parent_author/1`, `Posts.trigger_like_notification/2`, and `Posts.notify_reblog/1`, notifications inspect `post.organization_id` or `parent.organization_id`. If present, `target_recipient_id` targets the organization and `organization_id` is persisted in the notification record.<br>3. **Inbox Isolation:** `NotificationController` extracts `opts = notification_opts(conn)` based on `conn.assigns[:current_organization]`. `Notifications.scope_notification_context/3` enforces that personal views query `where: n.user_id == ^user_id and is_nil(n.organization_id)`, preventing organization activity from bleeding into the personal inbox. | **RESOLVED (Zero Defect)** | **Backend Schema & Context:**<br>• [`notification.ex:L25-L65`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notification.ex#L25-L65)<br>• [`notifications.ex:L18-L67, L115-L128, L261-L294`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/notifications/notifications.ex#L18-L294)<br><br>**Dispatch Logic:**<br>• [`posts.ex:L1067-L1085`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/posts.ex#L1067-L1085)<br>• [`posts.ex:L2168-L2195`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/posts.ex#L2168-L2195)<br>• [`posts.ex:L2538-L2565`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/posts/posts.ex#L2538-L2565)<br><br>**Controller:**<br>• [`notification_controller.ex:L9-L57`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/notifications/notification_controller.ex#L9-L57) |

---

### Gap 4: Unified Session Global Logout

| Requirement | Current State | Defect Severity | Exact File Citations |
|---|---|---|---|
| Triggering the logout action from the user interface must instantly terminate the underlying sessions and clear all token associations for *both* the personal account context and any organization account tokens tied to that session. | **RESOLVED (Fully Enforced)**<br>1. **Frontend Execution:** Both `useLogout.js` and `useAuthStore.jsx:executeLogout` issue an explicit `DELETE /api/users/logout` request with the Bearer token before purging `localStorage` keys (`auth_token`, `user_token`, `socket_token`, `auth_user`, `active_session_private_key`) and resetting Zustand and TanStack caches.<br>2. **Backend Server-Side Revocation:** When `DELETE /api/users/logout` is received by `SessionController.delete/2`, the server extracts the token, resolves `{user, _inserted_at}`, and invokes `Accounts.revoke_user_session_tokens(user)`. This queries `where: t.user_id == ^user.id and (t.context == "session" or like(t.context, "session:org:%"))` and deletes **all** active personal and organization session tokens for that user in PostgreSQL. | **RESOLVED (Zero Defect)** | **Frontend Hooks & Store:**<br>• [`useLogout.js:L20-L50`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useLogout.js#L20-L50)<br>• [`useAuthStore.jsx:L189-L230`](file:///c:/SanWork/WebWork/Kollective99/kollective-fe/src/store/auth/useAuthStore.jsx#L189-L230)<br><br>**Backend Controller & Accounts:**<br>• [`session_controller.ex:L104-L123`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/controllers/accounts/session_controller.ex#L104-L123)<br>• [`accounts.ex:L420-L427`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L420-L427)<br>• [`accounts.ex:L590-L607`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective/accounts/accounts.ex#L590-L607) |

---

## Section 5: Conclusion & Summary of Architectural Conformance

The re-scan of the codebase confirms that all four identified architectural gaps have been resolved with full cross-layer alignment:

1. **Gate Plugs & Personal Enforcement**:
   - [`RequirePersonalAccount`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/require_personal_account.ex) is wired directly into `EventParticipantController`, `ActionController`, and `BusinessController`, and is exposed as pipeline `:require_personal_account` in [`router.ex:L48-L50`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/router.ex#L48-L50).
2. **Context Propagation & Plug Normalization**:
   - [`APIAuth`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/api_auth.ex) and [`AssignOrganization`](file:///c:/SanWork/WebWork/Kollective99/kollective-elixir/lib/kollective_web/plugs/assign_organization.ex) now synchronize cleanly, handling `x-organization-id`, `x-workspace-context-id`, and `x-active-account-id` transparently without state dropping.
3. **Strict Notification Partitioning**:
   - The PostgreSQL schema and Ecto queries enforce complete partition between personal and organization notifications via `organization_id` foreign keys and contextual query scoping.
4. **Global Database-Backed Logout**:
   - Both client-side entry points (`useLogout` and `useAuthStore.executeLogout`) communicate with `DELETE /api/users/logout`, triggering PostgreSQL revocation across all active personal and organization token contexts via `Accounts.revoke_user_session_tokens/1`.
