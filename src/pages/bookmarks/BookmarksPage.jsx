// src/pages/BookmarksPage.jsx
import { useState } from 'react';
import { BookmarksFeed } from '../../features/bookmarks/BookmarksFeed';
import { cn } from "@/lib/utils";

export const BookmarksPage = () => {
    const [activeFilter, setActiveFilter] = useState('All');

    const filters = ['All', 'Media', 'Links'];

    return (
        <div data-testid="bookmarks-page" className="w-full max-w-[1280px] mx-auto px-4 md:px-0 flex flex-col lg:flex-row gap-12 text-left">
            <div className="flex-1 min-w-0 flex flex-col gap-6 max-w-3xl">

            {/* 🧭 Header & Category Toolbar Row Layout Panel */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2 border-b border-white/5 pb-6 select-none font-sans">
                <div className="space-y-1">
                    <h1 className="font-serif font-bold text-3xl text-foreground tracking-tight">
                        Saved Posts
                    </h1>
                    <p className="text-xs font-medium text-text-secondary">
                        Archive of your saved posts and resources.
                    </p>
                </div>

                {/* Filter Selection Tabs Chips */}
                <div className="flex gap-2 self-start md:self-auto overflow-x-auto pb-1 no-scrollbar w-full sm:w-auto" role="tablist">
                    {filters.map((filter) => {
                        const isActive = activeFilter === filter;
                        return (
                            <button
                                type="button"
                                key={filter}
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveFilter(filter)}
                                className={cn(
                                    "px-3.5 py-1.5 rounded-full font-medium text-sm transition-colors border whitespace-nowrap cursor-pointer outline-none",
                                    isActive
                                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                        : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
                                )}
                            >
                                {filter}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ⚡ LOAD THE SEPARATED LOGIC VIRTUALIZED SCROLL FEED ENGINE */}
            <div className="w-full relative">
                <BookmarksFeed activeFilter={activeFilter} />
            </div>
            </div>
        </div>
    );
};
