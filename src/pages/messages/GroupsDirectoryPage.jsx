// src/pages/messages/GroupsDirectoryPage.jsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    Building2,
    Globe2,
    Hash,
    Loader2,
    Lock,
    MapPin,
    Plus,
    Search,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/apiClient';
import { cn } from '../../lib/utils';
import { UserAvatar } from '../../components/accounts/UserAvatar';
import { RoleBadge } from '../../components/accounts/RoleBadge';
import { CreateGroupChatModal } from '../../features/conversations/components/CreateGroupChatModal';

const TABS = [
    { value: 'all', label: 'All Rooms' },
    { value: 'local', label: 'Local & Constituency Rooms' },
    { value: 'public', label: 'Public Civic Groups' },
];

const TOPIC_CHIPS = [
    'housing',
    'transit',
    'environment',
    'education',
    'safety',
    'health',
    'labor',
    'elections',
];

function visibilityMeta(room) {
    if (room.visibility === 'local_room') {
        return {
            Icon: MapPin,
            label: room.jurisdiction_label
                ? `Local Room • ${room.jurisdiction_label}`
                : 'Local Civic Room',
            className:
                'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        };
    }

    return {
        Icon: Globe2,
        label: 'Public Civic Group',
        className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    };
}

export default function GroupsDirectoryPage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState('all');
    const [activeTopic, setActiveTopic] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [joiningId, setJoiningId] = useState(null);

    useEffect(() => {
        const handle = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
        return () => clearTimeout(handle);
    }, [searchInput]);

    const { data: rooms = [], isLoading } = useQuery({
        queryKey: ['group-directory', activeTab, activeTopic, searchQuery],
        queryFn: async () => {
            const params = new URLSearchParams({ tab: activeTab });
            if (activeTopic) params.set('topic', activeTopic);
            if (searchQuery) params.set('q', searchQuery);

            const res = await apiFetch(
                `/api/v1/conversations/groups/discover?${params.toString()}`
            );

            return Array.isArray(res) ? res : res?.data || [];
        },
        staleTime: 10000,
        refetchOnWindowFocus: true,
    });

    const activeFilterLabel = useMemo(
        () => TABS.find((tab) => tab.value === activeTab)?.label || 'All Rooms',
        [activeTab]
    );

    const handleJoin = async (room) => {
        setJoiningId(room.id);
        try {
            await apiFetch(`/api/v1/conversations/${room.id}/join`, { method: 'POST' });
            queryClient.invalidateQueries({ queryKey: ['conversations', 'inbox'] });
            queryClient.invalidateQueries({ queryKey: ['group-directory'] });
            toast.success(`Joined ${room.name || room.title}`);
            navigate(`/messages/${room.id}`);
        } catch (err) {
            toast.error(err?.message || 'Could not join this room.');
        } finally {
            setJoiningId(null);
        }
    };

    return (
        <div className="max-w-[1280px] mx-auto px-4 md:px-0 text-text-primary flex flex-col gap-6 pb-10">
            {/* Header */}
            <div className="flex flex-col gap-4">
                <button
                    type="button"
                    onClick={() => navigate('/messages')}
                    className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                    <ArrowLeft className="h-4 w-4 stroke-[2.5px]" />
                    Back to Messages
                </button>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0">
                        <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground">
                            Group Directory
                        </h1>
                        <p className="mt-1 text-sm font-medium text-muted-foreground">
                            Discover public civic groups and local constituency rooms near you.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex w-fit items-center gap-2 rounded-xl bg-primary-container px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:brightness-110 active:scale-95"
                    >
                        <Plus className="h-4 w-4 stroke-[2.5px]" />
                        Create Group
                    </button>
                </div>
            </div>

            {/* Filter tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
                {TABS.map((tab) => (
                    <button
                        key={tab.value}
                        type="button"
                        onClick={() => setActiveTab(tab.value)}
                        className={cn(
                            'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
                            activeTab === tab.value
                                ? 'bg-primary-container text-white shadow-sm'
                                : 'bg-muted text-muted-foreground hover:text-foreground'
                        )}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Search + topic chips */}
            <div className="flex flex-col gap-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search rooms by name, topic, or city..."
                        className="w-full rounded-xl border border-border bg-card py-3 pl-9 pr-10 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:border-primary-container focus:outline-none"
                    />
                    {searchInput && (
                        <button
                            type="button"
                            onClick={() => setSearchInput('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            aria-label="Clear search"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setActiveTopic('')}
                        className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
                            activeTopic === ''
                                ? 'border-primary-container/40 bg-primary-container/10 text-primary-container'
                                : 'border-border bg-card text-muted-foreground hover:text-foreground'
                        )}
                    >
                        All topics
                    </button>
                    {TOPIC_CHIPS.map((topic) => (
                        <button
                            key={topic}
                            type="button"
                            onClick={() => setActiveTopic((current) => (current === topic ? '' : topic))}
                            className={cn(
                                'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize transition-colors',
                                activeTopic === topic
                                    ? 'border-primary-container/40 bg-primary-container/10 text-primary-container'
                                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                            )}
                        >
                            <Hash className="h-3 w-3" />
                            {topic}
                        </button>
                    ))}
                </div>
            </div>

            {/* Directory grid */}
            {isLoading ? (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin text-primary-container" />
                    <span className="text-xs font-bold uppercase tracking-wider">Loading rooms...</span>
                </div>
            ) : rooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card/60 py-20 text-center">
                    <Users className="h-8 w-8 text-muted-foreground/60" />
                    <p className="text-sm font-bold text-foreground">No rooms found</p>
                    <p className="max-w-sm text-xs font-medium text-muted-foreground">
                        Nothing matches {activeFilterLabel.toLowerCase()}
                        {activeTopic ? ` with the #${activeTopic} topic` : ''}
                        {searchQuery ? ` for “${searchQuery}”` : ''}. Try another filter or create one.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {rooms.map((room) => {
                        const meta = visibilityMeta(room);
                        const Icon = meta.Icon;
                        const isPending = joiningId === room.id;
                        const creator = room.creator || {};

                        return (
                            <article
                                key={room.id}
                                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-none transition-colors hover:border-primary-container/30 dark:shadow-sm"
                            >
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wide',
                                            meta.className
                                        )}
                                    >
                                        <Icon className="h-3 w-3" />
                                        {meta.label}
                                    </span>
                                    {room.topic && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-bold capitalize text-muted-foreground">
                                            <Hash className="h-3 w-3" />
                                            {room.topic}
                                        </span>
                                    )}
                                </div>

                                <div className="min-w-0">
                                    <h2 className="truncate text-base font-black tracking-tight text-foreground">
                                        {room.name || room.title}
                                    </h2>
                                    <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs font-medium leading-relaxed text-muted-foreground">
                                        {room.description || 'No description provided yet.'}
                                    </p>
                                </div>

                                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
                                    <div className="flex min-w-0 items-center gap-2">
                                        {creator.id ? (
                                            <UserAvatar
                                                user={creator}
                                                name={creator.name || creator.username}
                                                avatar={creator.avatar}
                                                className="h-7 w-7"
                                                roundedClassName="rounded-full"
                                            />
                                        ) : (
                                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                                <Building2 className="h-3.5 w-3.5" />
                                            </span>
                                        )}
                                        <div className="min-w-0">
                                            <div className="flex min-w-0 items-center gap-1">
                                                <span className="truncate text-[11px] font-bold text-foreground">
                                                    {creator.name || creator.username || 'Kollective'}
                                                </span>
                                                {creator.id && <RoleBadge user={creator} size="xs" />}
                                            </div>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                                                <Users className="h-3 w-3" />
                                                {room.member_count || 0}{' '}
                                                {room.member_count === 1 ? 'member' : 'members'}
                                            </span>
                                        </div>
                                    </div>

                                    {room.is_member ? (
                                        <button
                                            type="button"
                                            onClick={() => navigate(`/messages/${room.id}`)}
                                            className="shrink-0 rounded-lg bg-primary-container px-3 py-1.5 text-xs font-bold text-white transition-all hover:brightness-110 active:scale-95"
                                        >
                                            Open Chat
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => handleJoin(room)}
                                            disabled={isPending || room.visibility === 'private'}
                                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary-container/30 bg-primary-container/10 px-3 py-1.5 text-xs font-bold text-primary-container transition-colors hover:bg-primary-container/20 disabled:opacity-50"
                                        >
                                            {isPending ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            ) : (
                                                <Plus className="h-3.5 w-3.5" />
                                            )}
                                            Join Room
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            <CreateGroupChatModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={(roomId) => {
                    queryClient.invalidateQueries({ queryKey: ['group-directory'] });
                    if (roomId) navigate(`/messages/${roomId}`);
                }}
            />

            {/* Reserved for future E2EE explainer / private invite legend */}
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Lock className="h-3 w-3" />
                Private invite-only rooms are never listed here. Invited members accept them in Requests.
            </p>
        </div>
    );
}
