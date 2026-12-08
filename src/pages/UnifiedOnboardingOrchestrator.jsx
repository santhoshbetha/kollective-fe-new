import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import VerificationBadge from '../components/VerificationBadge';
import RoleVerificationForm from '../features/verification/RoleVerificationForm';
import {
    useActivateCitizenRole,
    useMyRoleApplicationsQuery,
} from '../features/verification/useVerificationFeature';
import { ArrowLeft, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from "@/lib/utils";

const FlowLayout = ({ onBack, backLabel = "Back to Role Selection", children, maxWidth = "max-w-lg" }) => (
    <div className="flex flex-col justify-center items-center min-h-[70vh] p-4 gap-4 font-sans">
        <div className={cn("w-full flex justify-start", maxWidth)}>
            <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors cursor-pointer bg-transparent border-none outline-none"
            >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{backLabel}</span>
            </button>
        </div>
        {children}
    </div>
);

const ROLE_STEPS = {
    scholar: 'SCHOLAR_FLOW',
    journalist: 'JOURNALIST_FLOW',
    organization: 'ORG_FLOW',
    activist: 'ACTIVIST_FLOW',
};

const UnifiedOnboardingOrchestrator = ({ onFlowComplete }) => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const citizenMutation = useActivateCitizenRole();
    const { applications } = useMyRoleApplicationsQuery();
    const latestApplication = applications?.[0] || null;
    const applicationForRole = (role) =>
        applications?.find((application) => application.requested_role === role) || null;
    const initialStep = ROLE_STEPS[(searchParams.get('role') || '').toLowerCase()] || 'SELECTION';
    const [currentStep, setCurrentStep] = useState(initialStep);
    const [submittedRole, setSubmittedRole] = useState(null);

    const handleCitizen = () => {
        citizenMutation.mutate(undefined, {
            onSuccess: () => {
                onFlowComplete?.('citizen');
                navigate('/settings?tab=identity', { replace: true });
            },
        });
    };

    const handleApplicationSubmitted = (role) => {
        setSubmittedRole(role);
        onFlowComplete?.(role, { pending: true });
    };

    if (currentStep === 'JOURNALIST_FLOW') {
        return (
            <FlowLayout onBack={() => setCurrentStep('SELECTION')}>
                <RoleVerificationForm
                    role="journalist"
                    existingApplication={applicationForRole('journalist')}
                    onSubmitted={() => handleApplicationSubmitted('journalist')}
                />
            </FlowLayout>
        );
    }

    if (currentStep === 'SCHOLAR_FLOW') {
        return (
            <FlowLayout onBack={() => setCurrentStep('SELECTION')}>
                <RoleVerificationForm
                    role="scholar"
                    existingApplication={applicationForRole('scholar')}
                    onSubmitted={() => handleApplicationSubmitted('scholar')}
                />
            </FlowLayout>
        );
    }

    if (currentStep === 'ACTIVIST_FLOW') {
        return (
            <FlowLayout onBack={() => setCurrentStep('SELECTION')}>
                <div className="w-full max-w-lg space-y-4">
                    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-left">
                        <div className="text-rose-600 dark:text-rose-300 text-xs font-black tracking-widest uppercase mb-2 font-mono">
                            Frontline Activist Verification
                        </div>
                        <p className="text-sm text-text-secondary leading-relaxed">
                            Frontline badges are never self-granted. Submit campaign, union, or action proof and the admin review desk will evaluate it alongside the community jury route.
                        </p>
                    </div>
                    <RoleVerificationForm
                        role="activist"
                        existingApplication={applicationForRole('activist')}
                        onSubmitted={() => handleApplicationSubmitted('activist')}
                    />
                </div>
            </FlowLayout>
        );
    }

    if (currentStep === 'ORG_FLOW') {
        return (
            <FlowLayout onBack={() => setCurrentStep('SELECTION')}>
                <div className="w-full max-w-lg space-y-4">
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-left">
                        <div className="text-amber-700 dark:text-amber-300 text-xs font-black tracking-widest uppercase mb-2 font-mono">
                            News Organization Verification
                        </div>
                        <p className="text-sm text-text-secondary leading-relaxed">
                            Organization badges are reserved for verified public newsrooms, worker-led presses, and media houses. Submit your masthead, official domain, and authorization document for admin review.
                        </p>
                    </div>
                    <RoleVerificationForm
                        role="organization"
                        existingApplication={applicationForRole('organization')}
                        onSubmitted={() => handleApplicationSubmitted('organization')}
                    />
                </div>
            </FlowLayout>
        );
    }

    const roles = [
        {
            id: 'CITIZEN',
            title: 'Citizen / Worker',
            type: 'citizen',
            description: 'Standard profile for everyday feed reading and community participation. No document upload required.',
            hoverBorder: 'hover:border-primary',
            onClick: handleCitizen,
        },
        {
            id: 'SCHOLAR',
            title: 'Scholar / Researcher',
            type: 'scholar',
            description: 'Professors, researchers, economists, and academics. Requires credential, links, and document review.',
            hoverBorder: 'hover:border-emerald-500',
            onClick: () => setCurrentStep('SCHOLAR_FLOW'),
        },
        {
            id: 'ORGANIZATION',
            title: 'News Organization',
            type: 'organization',
            description: 'Official institutional accounts for newsrooms and publishing collectives. Requires masthead and authorization review.',
            hoverBorder: 'hover:border-secondary',
            onClick: () => setCurrentStep('ORG_FLOW'),
        },
        {
            id: 'JOURNALIST',
            title: 'Independent Journalist',
            type: 'journalist',
            description: 'Field correspondents, independent reporters, and camera crews. Requires byline links and press credential review.',
            hoverBorder: 'hover:border-tertiary',
            onClick: () => setCurrentStep('JOURNALIST_FLOW'),
        },
        {
            id: 'ACTIVIST',
            title: 'Frontline Activist',
            type: 'activist',
            description: 'Union coordinators, strike leads, and grassroots organizers. Requires proof of action and admin/jury review.',
            hoverBorder: 'hover:border-error',
            onClick: () => setCurrentStep('ACTIVIST_FLOW'),
        },
    ];

    return (
        <FlowLayout onBack={() => navigate('/settings')} backLabel="Back to Settings" maxWidth="max-w-xl">
            <div className="w-full max-w-xl border border-border bg-card p-6 sm:p-8 rounded-2xl shadow-sm font-sans text-text-primary">
                <div className="text-text-secondary text-xs font-bold tracking-widest uppercase mb-1 font-mono">
                    Account Classification
                </div>
                <h2 className="text-2xl font-black mb-2 uppercase tracking-tight text-text-primary">
                    Choose Your Role
                </h2>
                <p className="text-sm text-text-secondary leading-relaxed mb-6">
                    Citizen / Worker activates instantly. All other roles submit a verification package and keep your current badge until an admin approves it.
                </p>

                {submittedRole && (
                    <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        {submittedRole} application submitted. Pending Admin Review — your badge is unchanged until approval.
                    </div>
                )}

                {latestApplication && (
                    <div className="mb-4 rounded-xl border border-border bg-surface-container-low px-4 py-3 text-xs space-y-1">
                        <p className="font-black uppercase tracking-wider text-[10px] text-text-secondary font-mono">
                            Latest application: {String(latestApplication.requested_role || '').replace(/_/g, ' ')} · {String(latestApplication.status || '').replace(/_/g, ' ')}
                        </p>
                        {latestApplication.admin_notes && (
                            <p className="text-text-primary">{latestApplication.admin_notes}</p>
                        )}
                    </div>
                )}

                <div className="flex flex-col gap-3">
                    {roles.map((role) => (
                        <div
                            key={role.id}
                            onClick={role.onClick}
                            className={cn(
                                "border border-border bg-surface-container-low p-4 rounded-xl flex items-center justify-between cursor-pointer transition-all hover:bg-surface-container-high group",
                                role.hoverBorder
                            )}
                        >
                            <div className="space-y-1 min-w-0 pr-2">
                                <div className="text-base font-bold flex items-center gap-2 text-text-primary">
                                    <span>{role.title}</span>
                                    <VerificationBadge type={role.type} size="lg" />
                                </div>
                                <p className="text-sm text-text-secondary leading-relaxed">
                                    {role.description}
                                </p>
                            </div>
                            {role.type === 'citizen' && citizenMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin text-primary-container shrink-0" />
                            ) : (
                                <ChevronRight className="w-4 h-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </FlowLayout>
    );
};

export default UnifiedOnboardingOrchestrator;
