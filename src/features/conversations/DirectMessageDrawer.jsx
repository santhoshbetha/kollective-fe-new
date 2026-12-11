// src/features/conversations/DirectMessageDrawer.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    X,
    Send,
    MessageSquare,
    Loader2,
    Lock,
    Minimize2,
    Maximize2,
    ExternalLink,
    Paperclip,
    FileImage,
    Smile,
    Search,
    ChevronDown,
    ChevronUp,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { apiFetch } from '../../api/apiClient';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useDirectMessageStore } from '../../store/useDirectMessageStore';
import { useConversationChannel } from './hooks/useConversationChannel';
import { useChatKeyGate } from './hooks/useChatKeyGate';
import { encryptAndUploadAttachment } from './utils/mediaCrypto';
import { UserAvatar } from '../../components/accounts/UserAvatar';
import { RoleBadge } from '../../components/accounts/RoleBadge';
import { EmojiSelector } from '../../components/EmojiSelector';
import { ChatKeyRecoveryDialog } from './components/ChatKeyRecoveryDialog';

function TypingDots({ className = '' }) {
    return (
        <span className={cn('inline-flex items-center gap-1', className)} aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
        </span>
    );
}

// Individual single chat window dock component unit
function SingleChatWindow({ chat }) {
    const { conversationId: initialConvId, recipient, isMinimized: initialMinimized } = chat;
    const navigate = useNavigate();
    const closeDM = useDirectMessageStore((state) => state.closeDM);
    const toggleMinimize = useDirectMessageStore((state) => state.toggleMinimize);
    const setConvIdInStore = useDirectMessageStore((state) => state.setConversationIdForRecipient);
    const currentUser = useAuthStore((state) => state.user);
    const { hasKey, unlock } = useChatKeyGate(currentUser?.id);
    const queryClient = useQueryClient();

    const [resolvedConvId, setResolvedConvId] = useState(null);
    const activeConvId = resolvedConvId || (initialConvId ? String(initialConvId) : null);
    const [isResolvingConv, setIsResolvingConv] = useState(false);
    const [typedText, setTypedText] = useState('');
    const [resolveError, setResolveError] = useState(null);
    const [isUploadingMedia, setIsUploadingMedia] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showKeyDialog, setShowKeyDialog] = useState(false);

    const fileInputRef = useRef(null);
    const messagesEndRef = useRef(null);
    const isResolvingRef = useRef(false);

    const chatKey = recipient?.id || recipient?.username || recipient?.handle || initialConvId;
    const username = String(recipient?.username || recipient?.handle || recipient?.name || '')
        .replace(/^@/, '')
        .trim();
    const recipientName =
        recipient?.name ||
        recipient?.display_name ||
        (username ? `@${username}` : 'Conversation');
    const recipientHandle = recipient?.handle || (username ? `@${username}` : '');
    const profileRoute = username ? `/profile/${username}` : null;

    // Resolve or retrieve 1-on-1 conversation ID from server when missing.
    // Never create a thread while the E2EE key gate is locked.
    const resolveConversation = useCallback(async () => {
        if (!hasKey) return null;
        if (activeConvId) return activeConvId;
        if (isResolvingRef.current) return null;

        const userId = recipient?.id;
        if (!username && !userId) {
            setResolveError('User details unavailable.');
            return null;
        }

        isResolvingRef.current = true;
        setIsResolvingConv(true);
        setResolveError(null);

        try {
            const res = await apiFetch('/conversations', {
                method: 'POST',
                body: JSON.stringify({
                    username,
                    recipient_id: userId,
                }),
            });

            const convData = res?.data || res;
            const convId =
                convData?.id ||
                convData?.conversation_id ||
                (typeof convData === 'string' ? convData : null);

            if (convId) {
                const strId = String(convId);
                setResolvedConvId(strId);
                setConvIdInStore(chatKey, strId);
                return strId;
            }

            setResolveError('Could not start conversation.');
        } catch (err) {
            console.warn('Could not resolve conversation thread ID:', err);
            setResolveError(err?.message || 'Failed to establish chat pipe.');
        } finally {
            setIsResolvingConv(false);
            isResolvingRef.current = false;
        }

        return null;
    }, [activeConvId, chatKey, hasKey, recipient, setConvIdInStore, username]);

    useEffect(() => {
        if (activeConvId || !hasKey) return;

        // Defer the resolver so it is not a synchronous setState inside an effect.
        const timer = setTimeout(() => {
            resolveConversation();
        }, 0);

        return () => clearTimeout(timer);
    }, [activeConvId, hasKey, resolveConversation]);

    const { messages, isJoining, joinError, sendMessage, channel } = useConversationChannel(
        hasKey ? activeConvId : null
    );

    useEffect(() => {
        if (!initialMinimized && messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, initialMinimized]);

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (!hasKey || !typedText.trim()) return;

        const textToSend = typedText.trim();
        setTypedText('');

        try {
            let targetConvId = activeConvId;
            if (!targetConvId) {
                targetConvId = await resolveConversation();
            }
            if (targetConvId) {
                await sendMessage(textToSend);
                queryClient.invalidateQueries({ queryKey: ['conversations', 'inbox'] });
            }
        } catch (err) {
            console.error('Failed to send direct message:', err);
        }
    };

    const handleFileChange = async (e) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile || !activeConvId || !hasKey || !channel) return;

        setIsUploadingMedia(true);
        try {
            const partnerPublicKeyPem =
                recipient?.public_key || localStorage.getItem(`pubkey:${recipient?.id}`);

            if (!partnerPublicKeyPem) {
                throw new Error('Recipient public key is not available for secure attachments.');
            }

            const securePayload = await encryptAndUploadAttachment(
                selectedFile,
                partnerPublicKeyPem
            );

            channel.push('send_direct_message', {
                text: '[Attachment: Media Secured]',
                encrypted_content: '[Attachment: Media Secured]',
                ...securePayload,
            });
            queryClient.invalidateQueries({ queryKey: ['conversations', 'inbox'] });
        } catch (err) {
            console.error('Media transmission rejected:', err);
        } finally {
            setIsUploadingMedia(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const openFullInbox = () => {
        navigate(activeConvId ? `/messages/${activeConvId}` : '/messages');
    };

    return (
        <div
            className={cn(
                'pointer-events-auto flex w-80 shrink-0 select-none flex-col overflow-hidden rounded-t-2xl border border-b-0 border-border bg-card text-left font-sans shadow-xl transition-all duration-300 sm:w-96',
                initialMinimized ? 'h-14' : 'h-[460px] sm:h-[520px]'
            )}
        >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3.5 py-2.5">
                <button
                    type="button"
                    onClick={() => profileRoute && navigate(profileRoute)}
                    disabled={!profileRoute}
                    title={profileRoute ? 'Open profile' : recipientName}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left transition-colors hover:bg-muted/60 focus:outline-none disabled:cursor-default"
                >
                    <UserAvatar
                        user={recipient}
                        name={recipientName}
                        avatar={recipient?.avatar}
                        className="h-8 w-8 shrink-0"
                        showStatus
                        roundedClassName="rounded-full"
                    />

                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                            <h4 className="truncate text-sm font-bold text-foreground">
                                {recipientName}
                            </h4>
                            <RoleBadge user={recipient} size="xs" />
                            <Lock
                                className="h-3 w-3 shrink-0 text-emerald-500"
                                title="End-to-end encrypted"
                            />
                        </div>
                        <p className="truncate text-[11px] font-medium text-muted-foreground">
                            {recipientHandle || 'Encrypted conversation'}
                        </p>
                    </div>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                    <button
                        type="button"
                        onClick={openFullInbox}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        title="Expand to full inbox"
                    >
                        <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onClick={() => toggleMinimize(chatKey)}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        title={initialMinimized ? 'Expand chat' : 'Minimize chat'}
                    >
                        {initialMinimized ? (
                            <Maximize2 className="h-3.5 w-3.5" />
                        ) : (
                            <Minimize2 className="h-3.5 w-3.5" />
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => closeDM(chatKey)}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                        title="Close chat"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {!initialMinimized && (
                <>
                    {!hasKey ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-background/40 p-6 text-center">
                            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                                <Lock className="h-5 w-5" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-foreground">
                                    Unlock encrypted chat
                                </p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Your messaging keys are locked on this device. Unlock once to
                                    read and send messages here and in the full inbox.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowKeyDialog(true)}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                            >
                                Unlock / Set Up Keys
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto bg-background/40 p-4">
                                {isResolvingConv ? (
                                    <div className="flex flex-col items-center justify-center gap-2 py-20 text-xs text-muted-foreground">
                                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                        <span>Opening conversation…</span>
                                    </div>
                                ) : resolveError ? (
                                    <div className="space-y-1 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 text-center text-rose-500">
                                        <p className="text-xs font-bold">Chat setup error</p>
                                        <p className="text-[11px] font-medium">{resolveError}</p>
                                    </div>
                                ) : isJoining ? (
                                    <div className="flex flex-col items-center justify-center gap-2 py-20 text-xs text-muted-foreground">
                                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                        <span>Decrypting messages…</span>
                                        <TypingDots />
                                    </div>
                                ) : joinError ? (
                                    <div className="space-y-1 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 text-center text-rose-500">
                                        <p className="text-xs font-bold">Chat restricted</p>
                                        <p className="text-[11px] font-medium">{joinError}</p>
                                    </div>
                                ) : messages.length > 0 ? (
                                    messages.map((msg, idx) => {
                                        const isMe =
                                            msg.author?.id === currentUser?.id ||
                                            msg.sender_id === currentUser?.id ||
                                            msg.author?.username === 'me';
                                        const timestamp = msg.inserted_at
                                            ? new Date(msg.inserted_at).toLocaleTimeString([], {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            })
                                            : '';

                                        return (
                                            <div
                                                key={msg.id || `msg-${idx}`}
                                                className={cn(
                                                    'flex w-full items-end gap-2 text-left',
                                                    isMe ? 'justify-end' : 'justify-start'
                                                )}
                                            >
                                                {!isMe && (
                                                    <UserAvatar
                                                        user={recipient}
                                                        name={recipientName}
                                                        avatar={recipient?.avatar}
                                                        className="mb-0.5 h-6 w-6 shrink-0"
                                                        showStatus={false}
                                                        roundedClassName="rounded-full"
                                                    />
                                                )}
                                                <div className="flex max-w-[80%] flex-col gap-0.5">
                                                    {msg.file_url && (
                                                        <a
                                                            href={msg.file_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="flex items-center gap-2 rounded-xl border border-border bg-muted/60 p-2 text-[10px] text-foreground"
                                                        >
                                                            <FileImage className="h-4 w-4 text-primary" />
                                                            <span className="truncate font-semibold">
                                                                Encrypted attachment
                                                            </span>
                                                        </a>
                                                    )}
                                                    <div
                                                        className={cn(
                                                            'break-words rounded-2xl border p-3 text-xs font-medium leading-relaxed',
                                                            isMe
                                                                ? 'rounded-br-none border-primary bg-primary text-primary-foreground'
                                                                : 'rounded-bl-none border-border bg-muted text-foreground'
                                                        )}
                                                    >
                                                        {msg.text || msg.content || ''}
                                                    </div>
                                                    {timestamp && (
                                                        <div className="flex justify-end px-1 text-[10px] font-medium text-muted-foreground">
                                                            <span>{timestamp}</span>
                                                            {msg.is_sending && (
                                                                <span className="ml-1 animate-pulse text-primary">
                                                                    sending…
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="flex flex-col items-center justify-center gap-1 py-20 text-center text-xs text-muted-foreground">
                                        <MessageSquare className="mb-1 h-5 w-5 text-muted-foreground/60" />
                                        <span>End-to-end encrypted conversation with</span>
                                        <span className="font-bold text-foreground">
                                            {recipientName}
                                        </span>
                                        <TypingDots className="mt-2 opacity-60" />
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            <form
                                onSubmit={handleFormSubmit}
                                className="relative flex shrink-0 items-center gap-1.5 border-t border-border bg-muted/40 p-2.5"
                            >
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                    className="hidden"
                                    accept="image/*,application/pdf,video/*"
                                />

                                <button
                                    type="button"
                                    disabled={isUploadingMedia || isJoining}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                                    title="Attach secure file"
                                >
                                    {isUploadingMedia ? (
                                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                    ) : (
                                        <Paperclip className="h-4 w-4" />
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowEmojiPicker((prev) => !prev)}
                                    className={cn(
                                        'rounded-full p-2 transition-colors hover:bg-muted hover:text-foreground',
                                        showEmojiPicker
                                            ? 'bg-primary/10 text-primary'
                                            : 'text-muted-foreground'
                                    )}
                                    title="Insert emoji"
                                >
                                    <Smile className="h-4 w-4" />
                                </button>

                                {showEmojiPicker && (
                                    <EmojiSelector
                                        onSelect={(emoji) => {
                                            setTypedText((prev) => prev + emoji);
                                            setShowEmojiPicker(false);
                                        }}
                                        onClose={() => setShowEmojiPicker(false)}
                                        className="bottom-14 left-0 z-50"
                                    />
                                )}

                                <input
                                    type="text"
                                    placeholder={
                                        isUploadingMedia
                                            ? 'Encrypting attachment…'
                                            : 'Write a message…'
                                    }
                                    value={typedText}
                                    disabled={isUploadingMedia}
                                    onChange={(e) => setTypedText(e.target.value)}
                                    className="min-w-0 flex-1 rounded-full border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none disabled:opacity-40"
                                />

                                <button
                                    type="submit"
                                    disabled={!typedText.trim() || isUploadingMedia}
                                    className="flex shrink-0 items-center justify-center rounded-full bg-primary p-2.5 text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <Send className="h-3.5 w-3.5" />
                                </button>
                            </form>
                        </>
                    )}

                    {showKeyDialog && (
                        <ChatKeyRecoveryDialog
                            userUuid={currentUser?.id}
                            onRestored={(rawKey) => {
                                unlock(rawKey);
                                setShowKeyDialog(false);
                            }}
                            onClose={() => setShowKeyDialog(false)}
                        />
                    )}
                </>
            )}
        </div>
    );
}

// Multi-dock container exported for Mainlayout
export function DirectMessageDrawer() {
    const navigate = useNavigate();
    const location = useLocation();
    const activeChats = useDirectMessageStore((state) => state.activeChats) || [];
    const [isDockCollapsed, setIsDockCollapsed] = useState(false);
    const isMessagesRoute = location.pathname.startsWith('/messages');

    const { data: conversations = [] } = useQuery({
        queryKey: ['conversations', 'inbox'],
        queryFn: async () => {
            try {
                const res = await apiFetch('/conversations');
                return Array.isArray(res) ? res : res?.data || [];
            } catch {
                return [];
            }
        },
        staleTime: 30000,
        refetchOnWindowFocus: false,
    });

    const unreadCount = conversations.reduce(
        (total, conversation) => total + (Number(conversation?.unread_count) || 0),
        0
    );

    const toggleDock = () => {
        if (activeChats.length === 0) {
            navigate('/messages');
            return;
        }
        setIsDockCollapsed((prev) => !prev);
    };

    return (
        <div data-testid="messaging-dock" className="pointer-events-none fixed bottom-20 right-2 z-30 flex max-w-full items-end gap-3 overflow-hidden p-1 md:bottom-0 sm:right-4">
            {!isMessagesRoute &&
                !isDockCollapsed &&
                activeChats.map((chat, idx) => {
                    const key =
                        chat.recipient?.id ||
                        chat.recipient?.username ||
                        chat.conversationId ||
                        `chat-${idx}`;
                    return <SingleChatWindow key={key} chat={chat} />;
                })}

            {!isMessagesRoute && (
                <div className="pointer-events-auto flex shrink-0 items-center rounded-t-2xl border border-b-0 border-border bg-card shadow-xl">
                    <button
                        type="button"
                        onClick={toggleDock}
                        className="flex items-center gap-2 rounded-tl-2xl px-3.5 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-muted/60"
                        title={isDockCollapsed ? 'Expand messaging dock' : 'Collapse messaging dock'}
                    >
                        <MessageSquare className="h-4 w-4 text-primary" />
                        <span>Messaging</span>
                        {unreadCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                        )}
                        {isDockCollapsed ? (
                            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/messages')}
                        className="rounded-tr-2xl border-l border-border px-3 py-2.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                        title="Search or start a new message"
                    >
                        <Search className="h-4 w-4" />
                    </button>
                </div>
            )}
        </div>
    );
}
