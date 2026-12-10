// src/features/events/components/EventBannerPicker.jsx
import { useRef, useState } from 'react';
import { ImagePlus, Layers, Trash2, UploadCloud } from 'lucide-react';
import { CategoryGraphic } from '../../../components/CategoryGraphic';
import { BannerPresetModal } from './BannerPresetModal';
import { isUsableEventBanner } from '../eventBannerPresets';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE = 8 * 1024 * 1024;

export function EventBannerPicker({
    variant = 'expanded',
    category,
    title,
    previewUrl,
    selectedPresetUrl = '',
    onFileSelect,
    onPresetSelect,
    onRemove,
    inputTestId = 'event-banner-input'
}) {
    const inputRef = useRef(null);
    const [isPresetModalOpen, setIsPresetModalOpen] = useState(false);
    const [fileError, setFileError] = useState('');

    const hasPreview = Boolean(previewUrl && isUsableEventBanner(previewUrl));
    const hasCustom = hasPreview;

    const openFilePicker = () => inputRef.current?.click();

    const handleFile = (file) => {
        if (!file) return;
        setFileError('');

        if (!ACCEPTED_TYPES.includes(file.type)) {
            setFileError('Please choose a PNG, JPG, or WebP image.');
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setFileError('Image is too large. Please choose a file under 8MB.');
            return;
        }

        onFileSelect(file);
    };

    const handleDrop = (event) => {
        event.preventDefault();
        event.stopPropagation();
        handleFile(event.dataTransfer?.files?.[0]);
    };

    const preview = (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-black/10 dark:border-white/5 bg-black/[0.02] dark:bg-black/40">
            {hasPreview ? (
                <img
                    src={previewUrl}
                    alt="Event cover preview"
                    className="h-full w-full object-cover"
                    onError={() => onRemove?.()}
                />
            ) : (
                <CategoryGraphic category={category} title={title || 'Event cover'} />
            )}
        </div>
    );

    const fileInput = (
        <input
            ref={inputRef}
            type="file"
            data-testid={inputTestId}
            accept={ACCEPTED_TYPES.join(',')}
            className="hidden"
            onChange={(event) => {
                handleFile(event.target.files?.[0]);
                event.target.value = '';
            }}
        />
    );

    const presetModal = (
        <BannerPresetModal
            open={isPresetModalOpen}
            onClose={() => setIsPresetModalOpen(false)}
            selectedUrl={selectedPresetUrl || previewUrl}
            onSelect={onPresetSelect}
        />
    );

    if (variant === 'compact') {
        return (
            <div className="w-full max-w-sm mx-auto bg-muted/40 dark:bg-surface-container rounded-2xl p-4 shadow-none dark:shadow-xl flex flex-col gap-3">
                {fileInput}
                <div className="flex justify-between items-center text-[14px] font-mono font-bold uppercase tracking-wider text-text-secondary select-none">
                    <span className="flex items-center gap-1.5">
                        <UploadCloud className="w-4 h-4 text-primary-container" /> Aspect Preview
                    </span>
                    <button
                        type="button"
                        onClick={() => setIsPresetModalOpen(true)}
                        className="text-primary-container font-black hover:opacity-85 bg-transparent border-none cursor-pointer outline-none"
                    >
                        Templates
                    </button>
                </div>

                {preview}

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={openFilePicker}
                        className="flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:bg-muted cursor-pointer"
                    >
                        Change
                    </button>
                    {hasCustom && (
                        <button
                            type="button"
                            onClick={onRemove}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-500 transition-colors hover:bg-rose-500/15 cursor-pointer"
                        >
                            <Trash2 className="h-3 w-3" />
                            Remove
                        </button>
                    )}
                </div>

                {fileError && (
                    <p className="text-[11px] font-semibold text-rose-500">{fileError}</p>
                )}

                {presetModal}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {fileInput}
            {preview}

            <button
                type="button"
                onClick={openFilePicker}
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
                className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-muted/30 px-4 py-5 text-center transition-colors hover:border-primary-container/60 hover:bg-muted/50 cursor-pointer"
            >
                <ImagePlus className="h-5 w-5 text-primary-container" />
                <span className="text-sm font-bold text-foreground">Upload Image</span>
                <span className="text-[11px] font-medium text-muted-foreground">PNG, JPG, or WebP</span>
            </button>

            {fileError && (
                <p className="text-xs font-semibold text-rose-500">{fileError}</p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
                <button
                    type="button"
                    onClick={() => setIsPresetModalOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground hover:border-primary-container/40 cursor-pointer"
                >
                    <Layers className="h-3.5 w-3.5" />
                    Choose from Presets
                </button>

                {hasCustom && (
                    <button
                        type="button"
                        onClick={onRemove}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-500 transition-colors hover:bg-rose-500/15 cursor-pointer"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove / Reset
                    </button>
                )}
            </div>

            {presetModal}
        </div>
    );
}
