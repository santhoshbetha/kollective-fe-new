// src/features/conversations/components/CreateGroupChatModal.jsx
import { useState, useEffect, useRef, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../../api/apiClient';
import { useAuthStore } from '../../../store/auth/useAuthStore';
import { Users, X, ShieldCheck, Loader2, MapPin, Globe2, Lock, Hash } from 'lucide-react';
import { cn } from '../../../lib/utils';

const VISIBILITY_OPTIONS = [
    {
        value: 'local_room',
        title: 'Local / Constituency Room',
        description:
            'Only residents of your city, state, or legislative constituency can discover and join.',
        Icon: MapPin,
    },
    {
        value: 'public',
        title: 'Public Civic Group',
        description: 'Every logged-in member can discover this room and join in one click.',
        Icon: Globe2,
    },
    {
        value: 'private',
        title: 'Private Invite-Only',
        description:
            'Hidden from the directory. Members can only join through a direct invite and Requests tab.',
        Icon: Lock,
    },
];

export function CreateGroupChatModal({ isOpen, onClose, onCreated }) {
    const queryClient = useQueryClient();
    const currentUser = useAuthStore((state) => state.user);

    const [groupTitle, setGroupTitle] = useState('');
    const [groupDescription, setGroupDescription] = useState('');
    const [topic, setTopic] = useState('');
    const [visibility, setVisibility] = useState('public');
    const [statusMessage, setStatusMessage] = useState('');
    const closeTimerRef = useRef(null);

    const creatorScope = useMemo(() => {
        const political = currentUser?.political_location || {};
        const districtCodes = [
            currentUser?.district_l1_id || political.district_l1_id,
            currentUser?.district_l2_id || political.district_l2_id,
            currentUser?.district_l3_id || political.district_l3_id,
        ]
            .filter(Boolean)
            .map(String);

        return {
            city: currentUser?.city_name || political.city_name || currentUser?.city || '',
            state: currentUser?.state || political.state || '',
            district_codes: districtCodes,
        };
    }, [currentUser]);

    useEffect(() => {
        return () => {
            if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
        };
    }, []);

    const resetForm = () => {
        setGroupTitle('');
        setGroupDescription('');
        setTopic('');
        setVisibility('public');
        setStatusMessage('');
    };

    // 🚀 DISTRIBUTED GROUP PROVISION MUTATION
    const createGroupMutation = useMutation({
        mutationFn: async (groupPayload) => {
            return await apiFetch('/api/v1/admin/chat_groups', {
                method: 'POST',
                body: JSON.stringify({ group: groupPayload }),
            });
        },
        onSuccess: (response) => {
            setStatusMessage('Group room allocated!');
            queryClient.invalidateQueries({ queryKey: ['conversations', 'inbox'] });
            queryClient.invalidateQueries({ queryKey: ['group-directory'] });

            closeTimerRef.current = setTimeout(() => {
                const freshRoom = response?.data || response;
                if (onCreated && freshRoom?.id) onCreated(freshRoom.id);
                resetForm();
                onClose();
            }, 900);
        },
        onError: (err) => {
            setStatusMessage(err?.message || 'Failed to create the group room.');
        },
    });

    if (!isOpen) return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!groupTitle.trim()) return;

        setStatusMessage('Provisioning room...');

        const payload = {
            title: groupTitle.trim(),
            description: groupDescription.trim(),
            topic: topic.trim(),
            visibility,
        };

        if (visibility === 'local_room') {
            payload.city = creatorScope.city;
            payload.state = creatorScope.state;
            payload.district_codes = creatorScope.district_codes;
        }

        createGroupMutation.mutate(payload);
    };

    const localScopeLabel = [creatorScope.city, creatorScope.state].filter(Boolean).join(', ');

    return (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-in fade-in duration-200">
            <div className="bg-card border border-border rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto custom-scrollbar p-6 space-y-5 shadow-2xl text-left transform animate-in zoom-in-95 duration-200">
                {/* Modal Top Header Bar */}
                <div className="flex items-center justify-between border-b border-border pb-3">
                    <div className="flex items-center gap-2">
                        <Users className="w-5 h-5 text-primary-container stroke-[2.5px]" />
                        <h3 className="text-base font-black text-foreground tracking-tight">
                            Create a Group Room
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-muted-foreground hover:text-foreground border-none bg-transparent outline-none cursor-pointer transition-colors"
                    >
                        <X className="w-5 h-5 stroke-[2.5px]" />
                    </button>
                </div>

                <form onSubmit={handleFormSubmit} className="space-y-4">
                    {/* Group Visibility Cards */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-mono font-black uppercase tracking-wider text-muted-foreground block ml-1">
                            Group Visibility
                        </label>
                        <div className="grid gap-2">
                            {VISIBILITY_OPTIONS.map((option) => {
                                const active = visibility === option.value;
                                const Icon = option.Icon;

                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        disabled={createGroupMutation.isPending}
                                        onClick={() => setVisibility(option.value)}
                                        className={cn(
                                            'flex items-start gap-3 rounded-2xl border p-3 text-left transition-colors',
                                            active
                                                ? 'border-primary-container/50 bg-primary-container/10'
                                                : 'border-border bg-muted/30 hover:border-primary-container/30'
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                                                active
                                                    ? 'border-primary-container/30 bg-primary-container/15 text-primary-container'
                                                    : 'border-border bg-card text-muted-foreground'
                                            )}
                                        >
                                            <Icon className="h-4 w-4 stroke-[2.2px]" />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block text-sm font-bold text-foreground">
                                                {option.title}
                                            </span>
                                            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                                                {option.description}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Local scope explainer */}
                    {visibility === 'local_room' && (
                        <div className="flex items-start gap-2 rounded-xl border border-primary-container/25 bg-primary-container/5 p-3">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-container" />
                            <p className="text-xs font-medium leading-relaxed text-foreground/80">
                                Discoverable and joinable by residents of{' '}
                                <strong className="text-foreground">
                                    {localScopeLabel || 'your local jurisdiction'}
                                </strong>
                                . Your city, state, and constituency are attached automatically.
                            </p>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-mono font-black uppercase tracking-wider text-muted-foreground block ml-1">
                            Group Room Title
                        </label>
                        <input
                            type="text"
                            placeholder="e.g. District 4 Logistics Hub"
                            required
                            disabled={createGroupMutation.isPending}
                            value={groupTitle}
                            onChange={(e) => setGroupTitle(e.target.value)}
                            className="w-full bg-muted/40 border border-border py-3 px-4 text-sm text-foreground rounded-xl focus:border-primary-container focus:outline-none placeholder:text-muted-foreground font-sans font-medium transition-colors"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-mono font-black uppercase tracking-wider text-muted-foreground block ml-1">
                            Topic
                        </label>
                        <div className="relative">
                            <Hash className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                placeholder="housing, transit, safety..."
                                disabled={createGroupMutation.isPending}
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                className="w-full bg-muted/40 border border-border py-3 pl-9 pr-4 text-sm text-foreground rounded-xl focus:border-primary-container focus:outline-none placeholder:text-muted-foreground font-sans font-medium transition-colors"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-mono font-black uppercase tracking-wider text-muted-foreground block ml-1">
                            Description
                        </label>
                        <textarea
                            placeholder="What is this room for? Who should join?"
                            rows="3"
                            disabled={createGroupMutation.isPending}
                            value={groupDescription}
                            onChange={(e) => setGroupDescription(e.target.value)}
                            className="w-full bg-muted/40 border border-border py-3 px-4 text-sm text-foreground rounded-xl focus:border-primary-container focus:outline-none placeholder:text-muted-foreground font-sans font-medium resize-none custom-scrollbar"
                        />
                    </div>

                    {statusMessage && (
                        <div className="p-3 bg-primary-container/5 border border-primary-container/20 rounded-xl flex items-center gap-2.5 font-mono text-[10px] font-bold uppercase select-none text-foreground/80">
                            {createGroupMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin text-primary-container shrink-0" />
                            ) : (
                                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 stroke-[2.5px]" />
                            )}
                            <span className="truncate">{statusMessage}</span>
                        </div>
                    )}

                    {/* Submit Row Action Panel */}
                    <div className="flex justify-end gap-2 pt-2 font-mono text-xs font-bold uppercase tracking-wider">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={createGroupMutation.isPending}
                            className="px-4 py-2.5 bg-muted text-muted-foreground rounded-xl hover:text-foreground transition-colors border-none outline-none cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={createGroupMutation.isPending || !groupTitle.trim()}
                            className="px-4 py-2.5 bg-primary-container text-white rounded-xl disabled:opacity-40 border-none outline-none shadow-md cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all"
                        >
                            {createGroupMutation.isPending ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Users className="w-3.5 h-3.5 stroke-[2.5px]" />
                            )}
                            <span>Create Room</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default CreateGroupChatModal;
