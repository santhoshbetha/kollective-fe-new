// src/pages/HashtagFeedPage.jsx
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { ArrowLeft, Hash, Loader2, SearchX } from 'lucide-react';
import { PostCard } from '../components/posts/PostCard';
import {
    flattenHashtagPages,
    useHashtagFeedQuery,
} from '../features/hashtags/useHashtagFeedQuery';
import { normalizeHashtag } from '../features/hashtags/hashtagUtils';
import { cn } from '../lib/utils';

const SCOPE_TABS = [
    { id: 'all', label: 'All' },
    { id: 'local', label: 'Local' },
    { id: 'state', label: 'State' },
    { id: 'country', label: 'Country' },
];

export function HashtagFeedPage() {
    const { tag: routeTag } = useParams();
    const navigate = useNavigate();

    const tag = normalizeHashtag(routeTag);
    const [scope, setScope] = useState('all');

    const handleBack = () => {
        if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) {
            navigate(-1);
            return;
        }
        navigate('/home');
    };

    const {
        data,
        isPending,
        isError,
        hasNextPage,
        isFetchingNextPage,
        fetchNextPage,
    } = useHashtagFeedQuery(tag, scope);

    const posts = useMemo(() => flattenHashtagPages(data), [data]);
    const postCount = data?.pages?.[0]?.post_count ?? posts.length;

    return (
        <div className="w-full max-w-[1280px] mx-auto px-4 md:px-0 flex flex-col lg:flex-row gap-12 pb-20 animate-in fade-in duration-200">
            <div className="flex-1 min-w-0 flex flex-col gap-5 max-w-3xl">
            {/* Editorial header card */}
            <section className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-none dark:shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={handleBack}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back</span>
                    </button>

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary">
                        <Hash className="w-3.5 h-3.5" />
                        <span>Hashtag Feed</span>
                    </span>
                </div>

                <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline gap-3">
                        <h1 className="font-serif font-bold tracking-tight text-foreground text-3xl sm:text-4xl break-words">
                            #{tag}
                        </h1>
                        <span
                            data-testid="hashtag-post-count"
                            className="inline-flex items-center rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-semibold text-muted-foreground"
                        >
                            {postCount} {postCount === 1 ? 'post' : 'posts'}
                        </span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
                        See what neighbors in your local constituencies — and the wider country — are
                        saying about #{tag}.
                    </p>
                </div>

                {/* Scope pills */}
                <div
                    className="flex flex-wrap items-center gap-2 pt-1"
                    role="tablist"
                    aria-label="Hashtag scope"
                >
                    {SCOPE_TABS.map((tab) => {
                        const active = scope === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setScope(tab.id)}
                                className={cn(
                                    'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                                    active
                                        ? 'bg-primary text-primary-foreground border-primary shadow-none'
                                        : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40'
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* Feed */}
            {isPending ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-muted-foreground select-none">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <p className="uppercase tracking-widest animate-pulse">Loading #{tag}…</p>
                </div>
            ) : isError ? (
                <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-none dark:shadow-sm space-y-2">
                    <SearchX className="w-8 h-8 text-primary mx-auto" />
                    <p className="font-bold text-foreground">Could not load #{tag}</p>
                    <p className="text-sm text-muted-foreground">
                        Please retry in a moment or explore another topic.
                    </p>
                </div>
            ) : posts.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-10 sm:p-12 text-center shadow-none dark:shadow-sm space-y-3">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Hash className="w-6 h-6" />
                    </span>
                    <p className="font-bold text-foreground text-base">
                        No posts for #{tag} in this scope yet
                    </p>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                        Try the All scope, or start the conversation by including #{tag} in your next post.
                    </p>
                    <button
                        type="button"
                        onClick={() => setScope('all')}
                        className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
                    >
                        Show all posts
                    </button>
                </div>
            ) : (
                <div
                    key={`${tag}-${scope}`}
                    className="flex flex-col border border-border bg-card rounded-2xl overflow-hidden shadow-none dark:shadow-sm"
                >
                    <Virtuoso
                        useWindowScroll
                        data={posts}
                        computeItemKey={(_index, post) => String(post?.id ?? _index)}
                        increaseViewportBy={350}
                        overscan={150}
                        endReached={() => {
                            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
                        }}
                        itemContent={(index, post) => (
                            <PostCard
                                post={post}
                                isLast={index === posts.length - 1 && !hasNextPage}
                            />
                        )}
                        components={{
                            Footer: () =>
                                isFetchingNextPage ? (
                                    <div className="py-8 flex flex-col items-center gap-3 border-t border-border text-[10px] text-muted-foreground select-none">
                                        <div className="w-5 h-5 rounded-full border-2 border-t-primary border-border animate-spin" />
                                        <p className="uppercase tracking-widest animate-pulse">
                                            Loading more posts…
                                        </p>
                                    </div>
                                ) : !hasNextPage ? (
                                    <div className="py-8 text-center border-t border-border select-none">
                                        <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
                                            End of posts for #{tag}
                                        </p>
                                    </div>
                                ) : null,
                        }}
                    />
                </div>
            )}
            </div>
        </div>
    );
}

export default HashtagFeedPage;
