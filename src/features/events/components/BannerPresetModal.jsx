// src/features/events/components/BannerPresetModal.jsx
import { useMemo, useState } from 'react';
import { Check, Image as ImageIcon, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { EVENT_BANNER_CATEGORIES, EVENT_BANNER_PRESETS } from '../eventBannerPresets';
import { cn } from '../../../lib/utils';

export function BannerPresetModal({ open, onClose, selectedUrl, onSelect }) {
    const [query, setQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('All');

    const filteredPresets = useMemo(() => {
        const token = query.trim().toLowerCase();

        return EVENT_BANNER_PRESETS.filter((preset) => {
            const matchesCategory =
                activeCategory === 'All' || preset.category === activeCategory;
            const matchesQuery =
                !token ||
                preset.name.toLowerCase().includes(token) ||
                preset.category.toLowerCase().includes(token);
            return matchesCategory && matchesQuery;
        });
    }, [query, activeCategory]);

    const handleSelect = (url) => {
        onSelect(url);
        onClose();
    };

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose(); }}>
            <DialogContent className="max-w-4xl w-full bg-white dark:bg-[#141414] border border-black/10 dark:border-white/10 text-left">
                <DialogHeader className="border-b border-border dark:border-white/10">
                    <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container/10 text-primary-container">
                            <ImageIcon className="h-4 w-4" />
                        </span>
                        <div>
                            <DialogTitle className="text-lg font-black tracking-tight text-foreground dark:text-white">
                                Event Banner Templates
                            </DialogTitle>
                            <p className="mt-0.5 text-xs font-medium text-muted-foreground dark:text-neutral-400">
                                Choose a curated template for your event cover.
                            </p>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4 px-6 py-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search templates..."
                                className="w-full rounded-xl border border-border dark:border-white/10 bg-card dark:bg-white/5 py-2.5 pl-9 pr-3 text-sm font-medium text-foreground dark:text-white placeholder:text-muted-foreground focus:border-primary-container focus:outline-none"
                            />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {EVENT_BANNER_CATEGORIES.map((category) => (
                                <button
                                    key={category}
                                    type="button"
                                    onClick={() => setActiveCategory(category)}
                                    className={cn(
                                        'rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer',
                                        activeCategory === category
                                            ? 'border-primary-container bg-primary-container text-white'
                                            : 'border-border dark:border-white/10 bg-card dark:bg-white/5 text-muted-foreground hover:text-foreground dark:hover:text-white'
                                    )}
                                >
                                    {category}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredPresets.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border dark:border-white/10 py-12 text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            No templates match your search.
                        </div>
                    ) : (
                        <div className="grid max-h-[52vh] grid-cols-2 gap-3 overflow-y-auto custom-scrollbar pr-1 sm:grid-cols-3">
                            {filteredPresets.map((preset) => {
                                const isSelected = selectedUrl === preset.url;

                                return (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() => handleSelect(preset.url)}
                                        className={cn(
                                            'group relative aspect-video overflow-hidden rounded-xl border text-left transition-all cursor-pointer',
                                            isSelected
                                                ? 'border-primary-container ring-2 ring-primary-container'
                                                : 'border-border dark:border-white/10 hover:border-primary-container/50'
                                        )}
                                    >
                                        <img
                                            src={preset.url}
                                            alt={preset.name}
                                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                                        <div className="absolute inset-x-2 bottom-2">
                                            <p className="truncate text-[11px] font-bold text-white">
                                                {preset.name}
                                            </p>
                                            <p className="text-[9px] font-mono uppercase tracking-wider text-white/60">
                                                {preset.category}
                                            </p>
                                        </div>
                                        {isSelected && (
                                            <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary-container text-white">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
