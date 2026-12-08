import RoleVerificationForm from '../features/verification/RoleVerificationForm';

const JournalistOnboardingForm = ({ onSubmitted, onSkip }) => {
    return (
        <div className="w-full max-w-lg space-y-4 font-sans">
            <RoleVerificationForm role="journalist" onSubmitted={onSubmitted} />
            {onSkip && (
                <button
                    type="button"
                    onClick={onSkip}
                    className="w-full rounded-xl border border-border bg-surface-container-low px-4 py-2.5 text-xs font-black uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors cursor-pointer font-mono"
                >
                    Keep my current role
                </button>
            )}
        </div>
    );
};

export default JournalistOnboardingForm;
