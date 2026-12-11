// src/features/businesses/components/BusinessGalleryManager.jsx
import { useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2 } from 'lucide-react';
import { validateImageFile } from '../../../utils/imageProcessing';

export const BUSINESS_GALLERY_LIMIT = 10;

export function BusinessGalleryManager({
    images = [],
    files = [],
    onChangeImages,
    onChangeFiles,
    error = ''
}) {
    const inputRef = useRef(null);
    const [urlInput, setUrlInput] = useState('');
    const [localError, setLocalError] = useState('');

    const total = images.length + files.length;
    const atLimit = total >= BUSINESS_GALLERY_LIMIT;

    const addFiles = (fileList) => {
        const incoming = Array.from(fileList || []);
        const accepted = [];
        let nextError = '';

        for (const file of incoming) {
            if (total + accepted.length >= BUSINESS_GALLERY_LIMIT) {
                nextError = `You can upload up to ${BUSINESS_GALLERY_LIMIT} gallery photos.`;
                break;
            }
            const validation = validateImageFile(file);
            if (validation) {
                nextError = validation;
                continue;
            }
            accepted.push(file);
        }

        setLocalError(nextError);
        if (accepted.length) onChangeFiles?.([...files, ...accepted]);
    };

    const addUrl = () => {
        const clean = urlInput.trim();
        if (!clean) return;
        if (atLimit) {
            setLocalError(`You can add up to ${BUSINESS_GALLERY_LIMIT} gallery photos.`);
            return;
        }
        if (!/^https?:\/\//i.test(clean)) {
            setLocalError('Enter a valid image URL starting with http(s)://');
            return;
        }
        setLocalError('');
        onChangeImages?.([...images, clean]);
        setUrlInput('');
    };

    return (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black uppercase tracking-wider text-text-primary font-mono">
                    Business Gallery Photos
                </h3>
                <span className="text-xs font-mono font-bold text-text-secondary">
                    {total} / {BUSINESS_GALLERY_LIMIT} images
                </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {images.map((url) => (
                    <div key={url} className="relative h-24 overflow-hidden rounded-lg border border-border bg-surface-container-low">
                        <img src={url} alt="Gallery" className="h-full w-full object-cover" />
                        <button
                            type="button"
                            onClick={() => onChangeImages?.(images.filter((item) => item !== url))}
                            aria-label="Remove gallery image"
                            className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-rose-600"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </button>
                    </div>
                ))}
                {files.map((file, index) => (
                    <div key={`${file.name}-${index}`} className="relative h-24 overflow-hidden rounded-lg border border-border bg-surface-container-low">
                        <div className="flex h-full w-full items-center justify-center px-2 text-center text-[10px] font-bold text-text-secondary break-all">
                            {file.name}
                        </div>
                        <button
                            type="button"
                            onClick={() => onChangeFiles?.(files.filter((_, idx) => idx !== index))}
                            aria-label="Remove gallery file"
                            className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-rose-600"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </button>
                    </div>
                ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
                <button
                    type="button"
                    disabled={atLimit}
                    onClick={() => inputRef.current?.click()}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-container-low px-3 text-xs font-bold text-text-secondary hover:border-primary-container hover:text-primary-container disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                    <ImagePlus className="h-4 w-4" /> {atLimit ? 'Gallery limit reached' : 'Add photos'}
                </button>
                <div className="relative flex-1">
                    <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                    <div className="flex gap-2">
                        <input
                            type="url"
                            value={urlInput}
                            onChange={(e) => setUrlInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }}
                            placeholder="https://... photo URL"
                            className="min-h-[44px] w-full rounded-xl border border-border bg-surface-container-low pl-9 pr-3 text-sm text-text-primary focus:border-primary-container focus:outline-none"
                        />
                        <button
                            type="button"
                            disabled={atLimit}
                            onClick={addUrl}
                            className="min-h-[44px] shrink-0 rounded-xl bg-primary-container px-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-40 cursor-pointer"
                        >
                            Add
                        </button>
                    </div>
                </div>
            </div>

            <input
                ref={inputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                data-testid="business-gallery-input"
                onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = '';
                }}
            />

            {(localError || error) && (
                <p className="text-xs font-semibold text-rose-500">{localError || error}</p>
            )}
        </section>
    );
}
