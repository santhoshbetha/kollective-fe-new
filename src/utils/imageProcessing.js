// src/utils/imageProcessing.js

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_WIDTH = 1600;
export const IMAGE_QUALITY = 0.85;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function validateImageFile(file) {
    if (!file) return null;
    if (!ALLOWED_TYPES.has(file.type)) {
        return 'Only JPEG, PNG, and WebP images are supported.';
    }
    if (file.size > IMAGE_MAX_BYTES) {
        return 'Image exceeds 5 MB limit. Please choose a smaller file.';
    }
    return null;
}

const readAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

/**
 * Downscales wide images to 1600px max width and re-encodes at 0.85 quality.
 * Falls back to the original file when canvas processing is unavailable.
 */
export async function optimizeImage(file) {
    const validationError = validateImageFile(file);
    if (validationError) throw new Error(validationError);

    if (typeof document === 'undefined' || typeof Image === 'undefined') return file;

    try {
        const dataUrl = await readAsDataUrl(file);
        const image = await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = dataUrl;
        });

        const scale = image.width > IMAGE_MAX_WIDTH ? IMAGE_MAX_WIDTH / image.width : 1;
        if (scale === 1 && file.size <= IMAGE_MAX_BYTES) return file;

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', IMAGE_QUALITY)
        );
        if (!blob) return file;

        const optimizedName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        return new File([blob], optimizedName, { type: 'image/jpeg', lastModified: Date.now() });
    } catch {
        return file;
    }
}
