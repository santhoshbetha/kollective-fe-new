// src/pages/actions/EditActionPage.jsx
import { useParams, useNavigate } from 'react-router-dom';
import { useActionDetailsQuery } from '../../features/organize/useOrganizeFeature';
import { ActionFormWizard } from '../../features/organize/ActionFormWizard';
import { Loader2, AlertCircle } from 'lucide-react';

export function EditActionPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { action, actionLoading, actionError } = useActionDetailsQuery(id);

    if (actionLoading) {
        return (
            <div className="max-w-[1280px] mx-auto px-4 md:px-0 py-24 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-10 h-10 animate-spin text-primary-container" />
                <p className="text-text-secondary text-sm font-bold uppercase tracking-widest font-mono">
                    Loading campaign...
                </p>
            </div>
        );
    }

    if (actionError || !action) {
        return (
            <div className="max-w-md mx-auto px-4 py-24 text-center">
                <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
                <h1 className="text-xl font-black text-text-primary mb-2">Campaign Not Found</h1>
                <p className="text-sm text-text-secondary mb-6">
                    The campaign you are trying to edit could not be loaded.
                </p>
                <button
                    type="button"
                    onClick={() => navigate(`/organize/${id}`)}
                    className="rounded-xl bg-primary-container px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 cursor-pointer"
                >
                    Back to Action
                </button>
            </div>
        );
    }

    return (
        <ActionFormWizard
            mode="edit"
            initialActionData={action}
            actionId={id}
            returnTo={`/organize/${id}`}
        />
    );
}
