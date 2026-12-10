import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useUnsavedChanges } from './useUnsavedChanges';

describe('useUnsavedChanges', () => {
    it('navigates immediately when the form is clean', () => {
        const action = vi.fn();
        const { result } = renderHook(() => useUnsavedChanges({ isDirty: false }));

        act(() => {
            result.current.requestNavigation(action);
        });

        expect(action).toHaveBeenCalledTimes(1);
        expect(result.current.isPromptOpen).toBe(false);
    });

    it('defers navigation until the user discards when dirty', () => {
        const action = vi.fn();
        const { result } = renderHook(() => useUnsavedChanges({ isDirty: true }));

        act(() => {
            result.current.requestNavigation(action);
        });

        expect(action).not.toHaveBeenCalled();
        expect(result.current.isPromptOpen).toBe(true);

        act(() => {
            result.current.discardChanges();
        });

        expect(action).toHaveBeenCalledTimes(1);
        expect(result.current.isPromptOpen).toBe(false);
    });

    it('keeps the user on the page when they choose to keep editing', () => {
        const action = vi.fn();
        const { result } = renderHook(() => useUnsavedChanges({ isDirty: true }));

        act(() => {
            result.current.requestNavigation(action);
        });

        act(() => {
            result.current.keepEditing();
        });

        expect(action).not.toHaveBeenCalled();
        expect(result.current.isPromptOpen).toBe(false);
    });
});
