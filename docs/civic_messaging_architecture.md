# 💬 Kollective99 Unified Civic Messaging Architecture

## Overview & Vision

Kollective99's messaging ecosystem is designed to bridge **civic organizing** and **neighborhood connectivity**. Rather than maintaining disjointed "DMs" and "Group Chats," Kollective99 merges all private communication into a single **Unified Civic Inbox** located at `/messages`.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ UNIFIED CIVIC INBOX (/messages)                                                        │
├───────────────────────────────┬────────────────────────────────────────────────────────┤
│  Tabs: [Direct] [Causes] [Geo]│ 👤 @sarah_district4 (District 4 Neighbor)              │
├───────────────────────────────┼────────────────────────────────────────────────────────┤
│ 🟢 Sarah Jenkins (District 4) │ ℹ️ "You both care about Clean River Action - Ward 2"   │
│ 💬 "Did you sign the petition?"│                                                        │
│ ───────────────────────────── │ [10:14 AM] Sarah: Did you see the public hearing date?│
│ 📣 Clean River Action Team    │ [10:15 AM] You: Yes, I added it to the calendar.      │
│ 👥 12 Members • "Meeting 7 PM"│                                                        │
│ ───────────────               │ ┌────────────────────────────────────────────────────┐ │
│ 📥 Message Requests (2)       │ │ 📎 Shared Action: Clean River Petition (District 4) │ │
│ ❓ Local Citizens             │ └────────────────────────────────────────────────────┘ │
└───────────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 🔒 1. Tiered Civic Contact Scoping & Permission Rules

To prevent spam while encouraging local organizing, direct messages follow **Tiered Civic Scoping**:

| Connection Tier | Condition | Access Level | Inbox Location |
| :--- | :--- | :--- | :--- |
| **Tier 1: Mutual Followers** | Both users follow each other | **Direct Access** (Instant 1-on-1 Chat) | Main `Direct` Inbox |
| **Tier 2: Co-Organizers** | Co-members of an Action, Event, or Committee | **Direct Access** (Scoped to Cause) | `Causes / Actions` Tab |
| **Tier 3: Local District Neighbors** | Verified users in the same City or L1/L2/L3 District | **Message Request** (Requires acceptance) | `Message Requests` Tab |
| **Tier 4: External / Strangers** | No common district, cause, or followers | **Blocked by Default** (or settings toggle) | Requests (if settings allow) |
| **Tier 0: Muted / Blocked** | User on block list | **Prohibited** (Cannot send or view) | N/A |

### Dynamic Civic Context Header
When two users open a chat, the header automatically displays their **shared civic connection**:
- *"Neighbor in District 4 (Hartford)"*
- *"Mutual Follower"*
- *"Co-Organizer in Clean Water Action"*

---

## 🏗️ 2. Core Feature Specifications

### A. Unified Inbox Layout (`/messages`)
1. **Left Sidebar (Conversation List)**:
   - Search bar for quick filtering across usernames, causes, and district topics.
   - Filter Tabs:
     - **Direct**: 1-on-1 messages with mutual followers & accepted requests.
     - **Causes / Events**: Group chats tied to active civic organizing projects.
     - **District**: Geo-scoped public/semi-private civic lobby discussions.
     - **Requests Badge**: Counter showing pending message requests from neighbors.
2. **Right Main Area (Active Thread)**:
   - **Header**: Avatar, display name, district badge, E2EE security indicator, shared cause context, and search/info drawer toggle.
   - **Message History**: Auto-scroll with cursor pagination (`before_id`), rich embeds for posts, events, polls, and action cards.
   - **Composer**: Text area with attachment upload (image/document), voice message recorder, emoji picker, and Action Card attachment button.

### B. Action & Post Sharing in Chat
Users can share platform entities directly inside chat bubbles:
- **Action Cards**: Send a clickable widget to join a volunteer campaign.
- **Event Invites**: Send RSVP cards for local town halls.
- **Polls**: Embed live voting widgets directly in cause group chats.
- **Posts / Voice Toasts**: Share district voice alerts for discussion.

---

## ⚡ 3. Technical Architecture & Endpoints

### Elixir Phoenix Channels & REST API
1. **WebSocket Channel**: `conversation:${conversationId}`
   - `new_message`: Incoming message event (with client `nonce` for de-duplication).
   - `user_typing`: Broadcasts typing indicators.
   - `read_receipt`: Updates `last_read_at` timestamp.
2. **REST Endpoints**:
   - `GET /api/v1/conversations`: Returns user's inbox list with unread counts & preloaded partner profiles.
   - `POST /api/v1/conversations`: Initializes or retrieves 1-on-1 room (`user_id` / `target_username`).
   - `GET /api/v1/conversations/:id/messages?before_id=...`: Fetches historical messages with cursor pagination.
   - `POST /api/v1/conversations/:id/messages`: Dispatches message with attachment & client nonce.
   - `POST /api/v1/conversations/:id/accept`: Accepts a pending message request from a neighbor.
   - `POST /api/v1/conversations/:id/decline`: Declines and hides a message request.

---

## 🚀 4. Step-by-Step Implementation Roadmap

1. **Step 1: REST API & Permission Guards Alignment**
   - Ensure `ConversationController` handles `status: "accepted" | "pending"` for message requests.
   - Verify `Chats.get_or_create_1on1` checks relationship and district proximity to assign request state.

2. **Step 2: Component Architecture (`src/features/messages/`)**
   - `MessagesPage.jsx`: Main 2-column layout.
   - `ConversationList.jsx`: Sidebar with tabs, search, unread badges, and request filter.
   - `ConversationItem.jsx`: Individual row showing partner avatar, district badge, last message, and time.
   - `ChatThread.jsx`: Main message viewport with real-time updates via `useConversationChannel`.
   - `ChatHeader.jsx`: Shared civic context badge & action drawer toggle.
   - `MessageBubble.jsx`: Renders text, E2EE indicator, attachments, and embedded Action Cards.
   - `MessageComposer.jsx`: Rich input with media upload & Action Card selector.

3. **Step 3: Navigation & Global Socket Badge Sync**
   - Add `/messages` route to `App.jsx`.
   - Wire `PhoenixSocketContext` unread counter to navigation bar message icon badge.
