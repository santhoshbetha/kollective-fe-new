// src/components/ImageUploader.jsx
import { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '../lib/utils';
import { Trash2, Edit2, ZoomIn, ZoomOut, RotateCcw, Image as ImageIcon, ImagePlus, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/Dialog';

const INVALID_IMAGE_VALUES = new Set([
    '',
    'null',
    'undefined',
    '[cropped upload image]',
    '[new cropped upload image]',
    'no_image_uploaded'
]);

function isValidImageValue(value) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed) return false;

    const lower = trimmed.toLowerCase();
    if (INVALID_IMAGE_VALUES.has(lower)) return false;
    if (lower.includes('missing.png')) return false;
    if (lower.includes('/images/placeholders/')) return false;
    if (lower.endsWith('/default-avatar.jpg') || lower.endsWith('/default-banner-bg.jpg')) return false;

    return true;
}

function normalizeImageValue(value) {
    return isValidImageValue(value) ? value : '';
}

/**
 * ImageUploader component for Kollective
 * Supports drag & drop file upload, previewing, cropping with aspect ratio & zoom, and image removal.
 */
export function ImageUploader({
    aspectRatio = 1, // 1 for square avatar, 3 for panoramic header banner
    maxSize = 5 * 1024 * 1024, // 5MB
    acceptedFileTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    value = '',
    onChange,
    onImageCropped,
    onImageRemove,
    className = '',
    mode = 'banner', // 'banner' | 'avatar' | 'compact'
    label = 'Upload Image',
    description = '',
    emptyTitle,
    emptySubtitle,
    inputTestId,
    onError,
    isUploading = false,
    fallbackInitials = 'A',
}) {
    const [previewImage, setPreviewImage] = useState(() => normalizeImageValue(value));
    const [failedPreview, setFailedPreview] = useState(null);
    const hasValidPreview = isValidImageValue(previewImage) && failedPreview !== previewImage;
    const [rawImage, setRawImage] = useState(null);
    const [isCropDialogOpen, setIsCropDialogOpen] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
    const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [error, setError] = useState(null);
    const [imageReady, setImageReady] = useState(false);

    const inputRef = useRef(null);
    const canvasRef = useRef(null);
    const sourceImageRef = useRef(null);

    // 🚀 SPEED OPTIMIZATION REF: Caches the image instance context *before* the modal renders
    const cachedImageInstanceRef = useRef(null);

    // Sync incoming value prop with previewImage state
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPreviewImage(normalizeImageValue(value));
    }, [value]);

    const handleFileSelect = (file) => {
        if (!file || isUploading) return;
        setError(null);
        if (onError) onError(null);

        if (!acceptedFileTypes.includes(file.type)) {
            const err = `File format not supported. Please select JPG, PNG, WEBP, or GIF.`;
            setError(err);
            if (onError) onError(err);
            return;
        }

        if (file.size > maxSize) {
            const err = `File is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Max limit is ${(maxSize / (1024 * 1024)).toFixed(0)}MB.`;
            setError(err);
            if (onError) onError(err);
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            // 🚀 THE LAUNCH SPEED FIX: Pre-cache the structural image instance asynchronously *before* popping the modal
            const img = new Image();
            img.onload = () => {
                cachedImageInstanceRef.current = img;
                setRawImage(reader.result);
                setZoom(1);
                setCropOffset({ x: 0, y: 0 });
                setIsCropDialogOpen(true); // Modal opens instantly because file reading is already complete
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isUploading) return;
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    // Helper to draw image onto canvas
    const drawOnCanvas = useCallback((img) => {
        if (!canvasRef.current || !img) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const sourceWidth = img.naturalWidth || img.width || 0;
        const sourceHeight = img.naturalHeight || img.height || 0;
        if (!sourceWidth || !sourceHeight) return;

        const cropBoxWidth = canvas.width || 480;
        const cropBoxHeight = canvas.height || 480 / aspectRatio;

        ctx.clearRect(0, 0, cropBoxWidth, cropBoxHeight);

        // Never allow a 0/NaN scale: zoom is clamped to >= 1 and the base
        // scale is the cover-fit ratio for the crop frame.
        const safeZoom = Number.isFinite(zoom) ? Math.max(1, zoom) : 1;
        const baseScale = Math.max(cropBoxWidth / sourceWidth, cropBoxHeight / sourceHeight);
        const scale = baseScale * safeZoom;
        const drawWidth = sourceWidth * scale;
        const drawHeight = sourceHeight * scale;

        const drawX = (cropBoxWidth - drawWidth) / 2 + cropOffset.x;
        const drawY = (cropBoxHeight - drawHeight) / 2 + cropOffset.y;

        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
    }, [zoom, cropOffset, aspectRatio]);

    // Canvas update loop. The custom Dialog mirrors `open` into an internal
    // `isOpen` state via useEffect, so the portal (and <canvas>) mount one
    // render later than `isCropDialogOpen`. Retry across animation frames until
    // the canvas is mounted and its container has non-zero dimensions, then draw.
    useEffect(() => {
        if (!isCropDialogOpen || !rawImage) return;

        let cancelled = false;
        let frameId;
        let attempts = 0;

        const attemptDraw = () => {
            if (cancelled) return;

            const canvas = canvasRef.current;
            const container = canvas?.parentElement;
            const sourceImg = sourceImageRef.current;
            const cachedImg = cachedImageInstanceRef.current;
            const img =
                sourceImg && (sourceImg.naturalWidth || sourceImg.width) > 0
                    ? sourceImg
                    : cachedImg;
            const hasLayout = Boolean(container && container.clientWidth > 0 && container.clientHeight > 0);
            const hasImage = Boolean(img && (img.naturalWidth || img.width) > 0);

            if (canvas && hasLayout && hasImage && (imageReady || cachedImg)) {
                drawOnCanvas(img);
                return;
            }

            attempts += 1;
            if (attempts < 30) {
                frameId = requestAnimationFrame(attemptDraw);
            }
        };

        // Double rAF lets the dialog portal mount before the first draw.
        frameId = requestAnimationFrame(() => {
            frameId = requestAnimationFrame(attemptDraw);
        });

        return () => {
            cancelled = true;
            if (frameId) cancelAnimationFrame(frameId);
        };
    }, [isCropDialogOpen, rawImage, imageReady, zoom, cropOffset, drawOnCanvas]);

    const handleSourceImageLoad = () => {
        setImageReady(true);
    };

    const handleResetCrop = () => {
        setZoom(1);
        setCropOffset({ x: 0, y: 0 });
    };

    // Canvas mouse/touch drag panning handlers
    const handleCanvasMouseDown = (e) => {
        setIsDraggingCanvas(true);
        setDragStart({ x: e.clientX - cropOffset.x, y: e.clientY - cropOffset.y });
    };

    const handleCanvasMouseMove = (e) => {
        if (!isDraggingCanvas) return;
        setCropOffset({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y,
        });
    };

    const handleCanvasMouseUp = () => {
        setIsDraggingCanvas(false);
    };

    const handleApplyCrop = () => {
        const sourceImg = sourceImageRef.current;
        const cachedImg = cachedImageInstanceRef.current;
        const img =
            sourceImg && (sourceImg.naturalWidth || sourceImg.width) > 0
                ? sourceImg
                : cachedImg;
        if (!rawImage || !img) return;

        const sourceWidth = img.naturalWidth || img.width || 0;
        const sourceHeight = img.naturalHeight || img.height || 0;
        if (!sourceWidth || !sourceHeight) return;

        // Create a separate offscreen export canvas to render final crisp pixels
        const exportCanvas = document.createElement('canvas');
        const targetWidth = aspectRatio > 1 ? 1200 : 400;
        const targetHeight = targetWidth / aspectRatio;

        exportCanvas.width = targetWidth;
        exportCanvas.height = targetHeight;

        const ctx = exportCanvas.getContext('2d');
        if (ctx) {
            const previewCanvas = canvasRef.current;
            const previewWidth = previewCanvas ? previewCanvas.width : targetWidth;
            const previewHeight = previewCanvas ? previewCanvas.height : targetHeight;

            const safeZoom = Number.isFinite(zoom) ? Math.max(1, zoom) : 1;
            const scale = Math.max(previewWidth / sourceWidth, previewHeight / sourceHeight) * safeZoom;
            const drawWidth = sourceWidth * scale;
            const drawHeight = sourceHeight * scale;

            const drawX = (previewWidth - drawWidth) / 2 + cropOffset.x;
            const drawY = (previewHeight - drawHeight) / 2 + cropOffset.y;

            // Map preview scaling coordinates directly to high-res export target dimensions
            const ratioX = targetWidth / previewWidth;
            const ratioY = targetHeight / previewHeight;

            ctx.drawImage(img, drawX * ratioX, drawY * ratioY, drawWidth * ratioX, drawHeight * ratioY);

            const croppedDataUrl = exportCanvas.toDataURL('image/jpeg', 0.92);
            setPreviewImage(croppedDataUrl);
            setFailedPreview(null);

            if (onChange) onChange(croppedDataUrl);
            if (onImageCropped) onImageCropped(croppedDataUrl);

            setIsCropDialogOpen(false);
        }
    };

    const handleClearImage = (e) => {
        if (e) e.stopPropagation();
        setPreviewImage('');
        setFailedPreview(null);
        setRawImage(null);
        cachedImageInstanceRef.current = null;
        if (onChange) onChange('');
        if (onImageRemove) onImageRemove();
    };

    // Render logic for different modes: Avatar layout vs Banner
    if (mode === 'avatar') {
        return (
            <div className={cn("relative w-full text-left", className)}>
                <input
                    ref={inputRef}
                    type="file"
                    className="hidden"
                    accept={acceptedFileTypes.join(',')}
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                />

                <div
                    onClick={() => { if (!isUploading) inputRef.current?.click(); }}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className="rounded-xl border-2 border-dashed border-border hover:border-primary/60 bg-muted/40 hover:bg-muted/70 transition-colors p-4 shadow-none cursor-pointer flex items-center gap-4 group select-none"
                >
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden flex items-center justify-center bg-primary/15 border border-border text-2xl font-bold text-primary shrink-0">
                        {hasValidPreview ? (
                            <img
                                src={previewImage}
                                alt=""
                                onError={() => setFailedPreview(previewImage)}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="uppercase select-none">{fallbackInitials || 'A'}</span>
                        )}
                        {isUploading && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-full bg-black/55">
                                <Loader2 className="w-5 h-5 text-white animate-spin" />
                            </div>
                        )}
                    </div>

                    <div className="min-w-0 flex-1">
                        <h4 className="font-extrabold text-base sm:text-lg text-text-primary tracking-tight">
                            {label || 'Profile Photo'}
                        </h4>
                        <p className="text-sm text-muted-foreground leading-relaxed mt-0.5">
                            Click or drag photo to upload avatar • JPG, PNG, WebP
                        </p>
                        {description && (
                            <p className="text-xs text-text-secondary/80 mt-1 leading-relaxed">{description}</p>
                        )}
                        {hasValidPreview && (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleClearImage(); }}
                                className="mt-2 text-xs font-bold text-rose-500 hover:underline bg-transparent border-none cursor-pointer p-0"
                            >
                                Remove photo
                            </button>
                        )}
                        {error && <p className="text-xs text-rose-400 font-semibold mt-1 font-sans">{error}</p>}
                    </div>
                </div>

                {renderCropModal()}
            </div>
        );
    }

    // Default 'banner' / header panoramic image uploader mode
    return (
        <div className={cn("w-full flex flex-col gap-2 text-left", className)}>
            <input
                ref={inputRef}
                type="file"
                data-testid={inputTestId || "image-upload-input"}
                className="hidden"
                accept={acceptedFileTypes.join(',')}
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />

            <div
                onClick={() => { if (!isUploading) inputRef.current?.click(); }}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                className={cn(
                    "relative w-full rounded-xl border-2 border-dashed border-border hover:border-primary/60 bg-muted/40 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors select-none overflow-hidden group",
                    hasValidPreview ? "h-40" : "h-36"
                )}
            >
                {hasValidPreview ? (
                    <>
                        <img
                            src={previewImage}
                            alt=""
                            onError={() => setFailedPreview(previewImage)}
                            className="object-cover w-full h-40 rounded-xl"
                        />
                        <div className="absolute top-3 right-3 flex items-center gap-2">
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
                                className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-black/85 border border-white/10 cursor-pointer"
                            >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Change</span>
                            </button>
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleClearImage(); }}
                                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600/90 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-rose-600 border border-white/10 cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <ImagePlus className="w-6 h-6 text-primary" />
                        <span className="text-sm font-semibold text-foreground">
                            {emptyTitle || label || 'Upload Header Image'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {emptySubtitle || 'PNG, JPG, or WebP'}
                        </span>
                    </>
                )}

                {isUploading && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/45 backdrop-blur-sm text-white">
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <span className="text-xs font-bold uppercase tracking-wider">Uploading…</span>
                    </div>
                )}
            </div>
            {error && <p data-testid="image-upload-error" className="text-xs text-rose-400 font-semibold mt-1 font-sans">{error}</p>}

            {/* HIGH-PERFORMANCE INTUITIVE CROP DIALOG MODAL FRAME */}
            {renderCropModal()}
        </div>
    );

    function renderCropModal() {
        return (
            <Dialog open={isCropDialogOpen} onOpenChange={setIsCropDialogOpen}>
                <DialogContent className="max-w-lg bg-white dark:bg-[#141414] text-text-primary dark:text-white border border-black/10 dark:border-white/10 rounded-2xl p-6 shadow-2xl font-sans text-left">
                    <DialogHeader className="border-b border-black/5 dark:border-white/10 pb-4 p-0 bg-transparent flex flex-row items-center justify-between">
                        <DialogTitle className="text-lg font-black text-text-primary dark:text-white flex items-center gap-2 tracking-tight">
                            <ImageIcon className="w-5 h-5 text-primary-container shrink-0" />
                            <span>Crop &amp; Position Image</span>
                        </DialogTitle>
                    </DialogHeader>

                    <div className="py-4 flex flex-col items-center gap-4">
                        <p className="text-xs text-text-secondary font-medium self-start">
                            Drag image inside the boundaries below to position, then use the slider to adjust zoom scale features.
                        </p>

                        {/* Hardware-Accelerated Panning Canvas Canvas Stage Area Box */}
                        <div className="relative w-full aspect-video bg-neutral-950 rounded-xl overflow-hidden border border-black/5 dark:border-white/10 cursor-grab active:cursor-grabbing flex items-center justify-center select-none">
                            {/* Hidden source image: guarantees onLoad fires and gives us
                                reliable naturalWidth/naturalHeight before the first draw. */}
                            <img
                                ref={sourceImageRef}
                                src={rawImage || ''}
                                alt=""
                                draggable={false}
                                onLoad={handleSourceImageLoad}
                                className="hidden"
                            />
                            <canvas
                                ref={canvasRef}
                                width={480}
                                height={480 / aspectRatio}
                                onMouseDown={handleCanvasMouseDown}
                                onMouseMove={handleCanvasMouseMove}
                                onMouseUp={handleCanvasMouseUp}
                                onMouseLeave={handleCanvasMouseUp}
                                className="max-w-full max-h-full object-contain"
                            />
                        </div>

                        {/* Range Zoom Sliders Components Bar Row */}
                        <div className="w-full flex items-center gap-3 bg-surface-container-low p-3 rounded-xl border border-black/5 dark:border-white/5 select-none">
                            <ZoomOut className="w-4 h-4 text-text-secondary shrink-0" />
                            <input
                                type="range"
                                min="1"
                                max="3"
                                step="0.05"
                                value={zoom}
                                onChange={(e) => {
                                    const nextZoom = parseFloat(e.target.value);
                                    setZoom(Number.isFinite(nextZoom) ? Math.min(3, Math.max(1, nextZoom)) : 1);
                                }}
                                className="w-full h-1 bg-black/10 dark:bg-white/20 rounded-lg appearance-none cursor-pointer accent-primary-container outline-none"
                            />
                            <ZoomIn className="w-4 h-4 text-text-secondary shrink-0" />
                            <button
                                type="button"
                                onClick={handleResetCrop}
                                className="p-1 hover:text-primary-container text-text-secondary transition-colors cursor-pointer bg-transparent border-none outline-none"
                                title="Reset Zoom Vectors"
                            >
                                <RotateCcw className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <DialogFooter className="flex flex-row justify-end gap-3 pt-4 border-t border-black/5 dark:border-white/5 p-0 uppercase font-mono font-bold text-xs select-none">
                        <Button
                            type="button"
                            onClick={() => setIsCropDialogOpen(false)}
                            className="px-5 py-2.5 bg-surface-container-high dark:bg-[#222] hover:bg-black/5 dark:hover:bg-white/5 text-text-secondary dark:text-text-secondary hover:text-text-primary rounded-xl border border-black/10 dark:border-white/10 cursor-pointer text-xs font-bold font-mono outline-none"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            data-testid="apply-crop-btn"
                            onClick={handleApplyCrop}
                            className="px-6 py-2.5 bg-primary-container text-white rounded-xl shadow-lg cursor-pointer text-xs font-black border-none outline-none crimson-glow"
                        >
                            Apply &amp; Save
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        );
    }
}
