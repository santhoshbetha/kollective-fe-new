// src/components/posts/FollowedTagsList.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Hash, ExternalLink } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/apiClient';

export function FollowedTagsList({ className = '' }) {
    const navigate = useNavigate();

    const { data: followedTags = [], isLoading } = useQuery({
        queryKey: ['followed_tags'],
        queryFn: async () => {
            const res = await apiFetch('/api/v1/followed_tags');
            const rawList = res?.followed_tags || res?.data || (Array.isArray(res) ? res : []);
            return (Array.isArray(rawList) ? rawList : []).map((item) => {
                if (typeof item === 'string') return item.replace(/^#/, '');
                return (item?.name || item?.tag || '').replace(/^#/, '');
            }).filter(Boolean);
        },
        staleTime: 0,
        refetchOnMount: true,
        refetchOnWindowFocus: true,
    });

    return (
        <div className={`followed-tags-list flex flex-col gap-4 p-5 bg-[#141414] border border-[#262626] rounded-2xl shadow-xl w-full ${className}`}>
            {/* Header info */}
            <div className="flex items-center justify-between pb-3 border-b border-white/5 select-none">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-surface-container border border-white/5 flex items-center justify-center font-mono font-black text-primary-container text-sm">
                        #
                    </div>
                    <div>
                        <h2 className="text-base font-bold text-text-primary tracking-tight">Followed Tags</h2>
                        <p className="text-xs text-text-secondary">Custom topic streams and hashtags you actively monitor</p>
                    </div>
                </div>
                {followedTags.length > 0 && (
                    <span className="text-xs font-mono font-bold bg-surface-container px-2.5 py-1 rounded-full text-text-secondary border border-white/5">
                        {followedTags.length} {followedTags.length === 1 ? 'tag' : 'tags'}
                    </span>
                )}
            </div>

            {/* List / Grid Body */}
            {isLoading && followedTags.length === 0 ? (
                <div className="py-12 text-center text-xs font-mono text-text-secondary/50 animate-pulse">
                    Loading followed hashtags...
                </div>
            ) : followedTags.length === 0 ? (
                <div className="py-12 px-6 text-center border border-dashed border-white/10 rounded-xl bg-surface-container-lowest/30 flex flex-col items-center justify-center gap-2">
                    <Hash className="w-8 h-8 text-text-secondary/30" />
                    <p className="text-sm font-semibold text-text-primary">No Followed Hashtags</p>
                    <p className="text-xs text-text-secondary max-w-sm">
                        Follow hashtags across global timelines to track specific civic initiatives, news, and community topics here.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {followedTags.map((tag) => {
                        const cleanTag = tag.trim().toLowerCase();
                        return (
                            <button
                                key={cleanTag}
                                type="button"
                                onClick={() => navigate(`/timelines/tag/${encodeURIComponent(cleanTag)}`)}
                                className="group flex items-center justify-between p-3.5 rounded-xl bg-surface-container border border-white/5 hover:border-white/20 hover:bg-surface-container-high transition-all text-left cursor-pointer shadow-sm active:scale-[0.99]"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-surface-container-highest border border-white/5 flex items-center justify-center font-mono font-black text-primary-container text-sm group-hover:scale-105 transition-transform">
                                        #
                                    </div>
                                    <div>
                                        <span className="text-sm font-bold text-text-primary group-hover:text-primary-container transition-colors">
                                            # {cleanTag}
                                        </span>
                                        <p className="text-[11px] text-text-secondary">Topic Stream</p>
                                    </div>
                                </div>
                                <ExternalLink className="w-4 h-4 text-text-secondary group-hover:text-white transition-colors opacity-60 group-hover:opacity-100" />
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default FollowedTagsList;
