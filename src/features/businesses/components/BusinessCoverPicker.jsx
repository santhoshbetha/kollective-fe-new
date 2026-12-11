// src/features/businesses/components/BusinessCoverPicker.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2 } from 'lucide-react';
import { EntityCoverFallback, hasEntityCover } from '../../../utils/entityCovers';
import { validateImageFile } from '../../../utils/imageProcessing';
import { cn } from '@/lib/utils';

export function BusinessCoverPicker({
    mode = 'business',
    category,
    title = '',
    imageUrl = '',
    imageFile = null,
    onFileChange,
    onUrlChange,
    error = '',
    testId = 'business-image-input'
}) {
    const inputRef = useRef(null);
    const [localError, setLocalError] = useState('');

    const preview = useMemo(
        () => (imageFile ? URL.createObjectURL(imageFile) : ''),
        [imageFile]
    );

    useEffect(() => {
        if (!preview) return undefined;
        return () => URL.revokeObjectURL(preview);
    }, [preview]);

    const handleFile = (file) => {
        const validation = validateImageFile(file);
        if (validation) {
            setLocalError(validation);
            return;
        }
        setLocalError('');
        onFileChange?.(file);
    };

    const previewUrl = preview || imageUrl;
    const showFallback = !hasEntityCover(previewUrl);

    return (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black uppercase tracking-wider text-text-primary font-mono">
                    {mode === 'proposal' ? 'Proposal Image' : 'Main Cover Image'}
                </h3>
                {hasEntityCover(previewUrl) && (
                    <button
                        type="button"
                        onClick={() => {
                            onFileChange?.(null);
                            onUrlChange?.('');
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-bold text-text-secondary hover:text-rose-400 cursor-pointer"
                    >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                )}
            </div>

            <div className="relative h-40 sm:h-44 overflow-hidden rounded-xl border border-border bg-surface-container-low">
                {showFallback ? (
                    <EntityCoverFallback category={category} title={title} kind={mode} />
                ) : (
                    <img src={previewUrl} alt="Cover preview" className="h-full w-full object-cover" />
                )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-container-low px-3 text-xs font-bold text-text-secondary hover:border-primary-container hover:text-primary-container cursor-pointer"
                >
                    <ImagePlus className="h-4 w-4" /> Upload image
                </button>
                <div className="relative flex-1">
                    <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                    <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => onUrlChange?.(e.target.value)}
                        placeholder="https://... image URL"
                        className="min-h-[44px] w-full rounded-xl border border-border bg-surface-container-low pl-9 pr-3 text-sm text-text-primary focus:border-primary-container focus:outline-none"
                    />
                </div>
            </div>

            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                data-testid={testId}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = '';
                }}
            />

            {(localError || error) && (
                <p className={cn('text-xs font-semibold text-rose-500')}>{localError || error}</p>
            )}
        </section>
    );
}
