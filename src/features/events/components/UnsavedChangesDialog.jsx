// src/features/events/components/UnsavedChangesDialog.jsx
import { AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';

export function UnsavedChangesDialog({ open, onKeepEditing, onDiscard }) {
    return (
        <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onKeepEditing(); }}>
            <DialogContent className="max-w-md w-full bg-white dark:bg-[#141414] border border-black/10 dark:border-white/10 text-left">
                <DialogHeader className="border-b border-border dark:border-white/10">
                    <DialogTitle className="flex items-center gap-2 text-lg font-black tracking-tight text-foreground dark:text-white">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                            <AlertTriangle className="h-4 w-4" />
                        </span>
                        Discard unsaved changes?
                    </DialogTitle>
                </DialogHeader>

                <div className="px-6 py-5">
                    <p className="text-sm font-medium leading-relaxed text-muted-foreground dark:text-neutral-300">
                        You have unsaved event changes. If you leave now, your edits will be lost.
                    </p>
                </div>

                <DialogFooter className="border-t border-border dark:border-white/10 px-6 pb-6">
                    <button
                        type="button"
                        onClick={onKeepEditing}
                        className="rounded-xl border border-border dark:border-white/10 bg-card dark:bg-white/5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground dark:text-white transition-colors hover:bg-muted dark:hover:bg-white/10 cursor-pointer"
                    >
                        Keep Editing
                    </button>
                    <button
                        type="button"
                        onClick={onDiscard}
                        className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-rose-500 cursor-pointer"
                    >
                        Discard Changes
                    </button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
