import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { ProfileCoverBanner } from './ProfileCoverBanner';

describe('ProfileCoverBanner', () => {
    it('renders no image for an empty or sentinel banner URL', () => {
        const { container, rerender } = render(<ProfileCoverBanner bannerUrl="" />);
        expect(container.querySelector('img')).toBeNull();

        rerender(<ProfileCoverBanner bannerUrl="[Cropped Upload Image]" />);
        expect(container.querySelector('img')).toBeNull();
    });

    it('renders a valid banner with empty alt text', () => {
        const { container } = render(
            <ProfileCoverBanner bannerUrl="https://cdn.example.com/cover.jpg" />
        );

        const img = container.querySelector('img');
        expect(img).not.toBeNull();
        expect(img.getAttribute('alt')).toBe('');
        expect(img.getAttribute('src')).toContain('cover.jpg');
    });

    it('removes the broken image and keeps the fallback text-free', () => {
        const { container } = render(
            <ProfileCoverBanner bannerUrl="https://cdn.example.com/broken.jpg" />
        );

        fireEvent.error(container.querySelector('img'));

        expect(container.querySelector('img')).toBeNull();
        expect(container.textContent).not.toContain('User profile cover canvas banner');
    });

    it('shows the Edit Cover control only for the owner', () => {
        const onEditCover = vi.fn();
        const { getByText, queryByText, rerender } = render(
            <ProfileCoverBanner bannerUrl="" isOwnProfile onEditCover={onEditCover} />
        );

        fireEvent.click(getByText('Edit Cover'));
        expect(onEditCover).toHaveBeenCalled();

        rerender(<ProfileCoverBanner bannerUrl="" isOwnProfile={false} onEditCover={onEditCover} />);
        expect(queryByText('Edit Cover')).toBeNull();
    });
});
