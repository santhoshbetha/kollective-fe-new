// src/pages/businesses/EditBusinessPage.jsx
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { useBusinessDetailsQuery } from '../../features/businesses/useBusinessesFeature';
import { BusinessForm } from '../../features/businesses/BusinessForm';

export function EditBusinessPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { business, businessLoading, businessError } = useBusinessDetailsQuery(id);

    if (businessLoading) {
        return (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary-container" />
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-text-secondary">Loading business…</p>
            </div>
        );
    }

    if (businessError || !business) {
        return (
            <div className="mx-auto max-w-md px-4 py-20 text-center">
                <AlertCircle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
                <h1 className="text-xl font-black text-text-primary">Business Not Found</h1>
                <p className="mt-2 text-sm text-text-secondary">This listing could not be loaded for editing.</p>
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

    return <BusinessForm mode="edit" initialBusinessData={business} businessId={id} />;
}
