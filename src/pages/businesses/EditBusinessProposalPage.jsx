// src/pages/businesses/EditBusinessProposalPage.jsx
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { useProposalDetailsQuery } from '../../features/businesses/useProposalsFeature';
import { ProposalForm } from '../../features/businesses/ProposalForm';

export function EditBusinessProposalPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { proposal, proposalLoading, proposalError } = useProposalDetailsQuery(id);

    if (proposalLoading) {
        return (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary-container" />
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-text-secondary">Loading proposal…</p>
            </div>
        );
    }

    if (proposalError || !proposal) {
        return (
            <div className="mx-auto max-w-md px-4 py-20 text-center">
                <AlertCircle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
                <h1 className="text-xl font-black text-text-primary">Proposal Not Found</h1>
                <p className="mt-2 text-sm text-text-secondary">This proposal could not be loaded for editing.</p>
                <button
                    type="button"
                    onClick={() => navigate('/businesses')}
                    className="mt-5 min-h-[44px] rounded-xl bg-primary-container px-5 text-xs font-black uppercase tracking-wider text-white"
                >
                    Back to Businesses
                </button>
            </div>
        );
    }

    return <ProposalForm mode="edit" initialProposalData={proposal} proposalId={id} />;
}
