// src/features/events/hooks/useUnsavedChanges.js
import { useCallback, useEffect, useRef, useState } from 'react';

export function useUnsavedChanges({ isDirty, isSubmitting = false }) {
    const pendingActionRef = useRef(null);
    const [isPromptOpen, setIsPromptOpen] = useState(false);

    useEffect(() => {
        if (!isDirty || isSubmitting) return undefined;

        const handleBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = '';
            return '';
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isDirty, isSubmitting]);

    const requestNavigation = useCallback(
        (action) => {
            if (!isDirty || isSubmitting) {
                if (typeof action === 'function') action();
                return true;
            }

            pendingActionRef.current = typeof action === 'function' ? action : null;
            setIsPromptOpen(true);
            return false;
        },
        [isDirty, isSubmitting]
    );

    const keepEditing = useCallback(() => {
        pendingActionRef.current = null;
        setIsPromptOpen(false);
    }, []);

    const discardChanges = useCallback(() => {
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        setIsPromptOpen(false);
        if (action) action();
    }, []);

    return {
        isPromptOpen,
        requestNavigation,
        keepEditing,
        discardChanges
    };
}
