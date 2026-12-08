import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateProposal } from '../../features/businesses/useProposalsFeature';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { ImageUploader } from '../../components/ImageUploader';
import { uploadProfileImageToR2 } from '../../utils/uploadMedia';
import { getLocalJurisdictions } from '../../utils/jurisdictionUtils';
import { ChevronDown, X, Target, Landmark, MapPin, Building2, Users } from 'lucide-react';
import { cn } from "@/lib/utils";

const CATEGORIES = [
    'Food & Beverage', 'Grocery Store', 'Healthcare', 'Transportation',
    'Retail & Crafts', 'Fitness & Wellness', 'Beauty & Personal Care',
    'Agriculture', 'Cleaning Services', 'Movers', 'Technology',
    'Professional Services', 'Legal Services', 'Tax Services',
    'Manufacturing', 'Construction'
];

export function PostBusinessProposalPage() {
    const navigate = useNavigate();
    const createProposalMutation = useCreateProposal();
    const user = useAuthStore((state) => state.user);
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const isOrg = activeAccount?.type === 'organization';
    const localJurisdictions = getLocalJurisdictions(user);

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        communityNeed: '',
        category: 'Technology',
        location: '',
        endorsementThreshold: '25',
        governanceModel: 'One member, one vote',
        decisionModel: 'Consensus with quorum',
        image: '',
        // 🧠 STRATEGIC METADATA (persisted inside proposal metadata JSONB)
        implementationStrategy: '',
        lookingFor: '',
        projectMilestones: '',
        cooperativeModel: '',
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    if (isOrg) {
        return (
            <div className="max-w-2xl mx-auto px-4 py-16 text-center">
                <div className="p-8 rounded-2xl bg-card border border-border shadow-none dark:shadow-sm space-y-4">
                    <span className="material-symbols-outlined text-4xl text-amber-500">lock</span>
                    <h2 className="text-2xl font-bold text-text-primary">Personal Profile Required</h2>
                    <p className="text-text-secondary text-sm">
                        Organizations are not permitted to submit business proposals. Please switch to your personal profile to submit a proposal.
                    </p>
                    <button
                        onClick={() => navigate('/businesses')}
                        className="px-6 py-2.5 rounded-xl bg-primary-container text-white font-bold text-sm cursor-pointer hover:brightness-110"
                    >
                        Return to Businesses
                    </button>
                </div>
            </div>
        );
    }

    const triggerToast = (msg, type = 'error') => {
        setToastMessage({ msg, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!formData.title.trim() || !formData.description.trim() || !formData.endorsementThreshold) {
            triggerToast('Please fill out the proposal title, description, and endorsement threshold.', 'error');
            return;
        }

        setIsSubmitting(true);

        try {
            let finalImageUrl = formData.image;
            if (formData.image && (formData.image.startsWith('data:') || formData.image instanceof File)) {
                finalImageUrl = await uploadProfileImageToR2(formData.image, 'proposal');
            }

            const endorsementThreshold = Math.max(1, parseInt(formData.endorsementThreshold, 10) || 25);

            // 🚀 STABILITY FIX: Wrapped user fields inside an optional chain to block runtime ReferenceErrors if signed out
            const currentOwnerHandle = user?.username || 'anonymous_organizer';

            const userCoords = (() => {
                if (user?.latitude && user?.longitude) return { latitude: user.latitude, longitude: user.longitude };
                if (typeof user?.location === 'string') {
                    const m = user.location.match(/POINT\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i);
                    if (m) return { longitude: parseFloat(m[1]), latitude: parseFloat(m[2]) };
                }
                return null;
            })();

            const proposalData = {
                name: formData.title.trim(),
                title: formData.title.trim(),
                description: formData.description.trim(),
                community_need: formData.communityNeed.trim(),
                category: formData.category,
                location: formData.location || 'Local District',
                address: formData.location || 'Local District',
                city: user?.city_name || '',
                state: user?.state || '',
                district_l1: user?.district_l1_id || undefined,
                district_l2: user?.district_l2_id || undefined,
                district_l3: user?.district_l3_id || undefined,
                // 🧠 STRATEGIC METADATA: mapped 1:1 onto backend metadata keys
                implementation_strategy: formData.implementationStrategy.trim(),
                looking_for: formData.lookingFor.trim(),
                project_milestones: formData.projectMilestones.trim(),
                cooperative_model: formData.cooperativeModel.trim(),
                latitude: userCoords?.latitude,
                longitude: userCoords?.longitude,
                profile_image_url: finalImageUrl || null,
                image: finalImageUrl || null,
                // 🤝 CO-OP GOVERNANCE: endorsement quorum replaces capital framing
                endorsement_threshold: endorsementThreshold,
                endorsementThreshold,
                governance_model: formData.governanceModel,
                decision_model: formData.decisionModel,
                status: 'Seeking support',
                metadata: {
                    endorsement_threshold: endorsementThreshold,
                    endorsement_quorum: endorsementThreshold,
                    governance_model: formData.governanceModel,
                    decision_model: formData.decisionModel,
                    location: formData.location || 'Local District',
                    community_need: formData.communityNeed.trim(),
                    state: user?.state || '',
                    city: user?.city_name || '',
                    district_l1: user?.district_l1_id || null,
                    district_l2: user?.district_l2_id || null,
                    district_l3: user?.district_l3_id || null,
                    implementation_strategy: formData.implementationStrategy.trim(),
                    looking_for: formData.lookingFor.trim(),
                    project_milestones: formData.projectMilestones.trim(),
                    cooperative_model: formData.cooperativeModel.trim(),
                    owner_handle: currentOwnerHandle,
                    owner_avatar: user?.avatar_url || user?.avatar || '',
                    image: finalImageUrl || null,
                    profile_image_url: finalImageUrl || null
                }
            };

            createProposalMutation.mutate(proposalData, {
                onSuccess: () => {
                    triggerToast('Community business proposal successfully published!', 'success');
                    setTimeout(() => {
                        setIsSubmitting(false);
                        navigate('/businesses', { state: { returnTab: 'proposals' } });
                    }, 1200);
                },
                onError: (err) => {
                    setIsSubmitting(false);
                    triggerToast(err?.message || 'Failed to publish business proposal.', 'error');
                }
            });
        } catch (error) {
            setIsSubmitting(false);
            triggerToast(error?.message || 'An error occurred during submission.', 'error');
        }
    };

    const returnToProposals = () => {
        navigate('/businesses', { state: { returnTab: 'proposals' } });
    };

    return (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 relative space-y-8 bg-transparent">
            {/* 🥞 Embedded Floating Toast Notification */}
            {toastMessage && (
                <div className={cn(
                    "fixed top-6 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 animate-in fade-in duration-200",
                    toastMessage.type === 'success' ? "bg-green-600 text-white" : "bg-[#a10836] text-white"
                )}>
                    <span>{toastMessage.msg}</span>
                    <button type="button" onClick={() => setToastMessage(null)} className="bg-transparent border-none text-white cursor-pointer ml-2">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* 🗺️ Breadcrumb & Navigation Actions Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-border pb-6 select-none text-left">
                <div>
                    <nav className="flex items-center gap-2 text-text-secondary text-[14px] font-mono font-bold mb-3 uppercase tracking-widest">
                        <span className="hover:text-text-primary cursor-pointer transition-colors" onClick={returnToProposals}>Business Proposals</span>
                        <ChevronDown className="w-3 h-3 text-text-secondary rotate-270" />
                        <span className="text-primary-container">Draft Proposal</span>
                    </nav>
                    <h1 className="font-headline-lg text-3xl font-black text-text-primary tracking-tight">New Business Proposal</h1>
                    <p className="text-text-secondary font-medium text-lg max-w-xl mt-1.5 leading-relaxed font-sans">
                        Draft your co-op concept for community backing. Set a clear need, target the right constituencies, and define the endorsement quorum that unlocks assembly review.
                    </p>
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto font-mono text-xs">
                    <button
                        type="button"
                        data-testid="submit-proposal-btn"
                        onClick={handleSubmit}
                        disabled={isSubmitting || createProposalMutation.isPending}
                        className="flex-1 sm:flex-none px-8 py-3 bg-primary-container text-white rounded-xl font-bold hover:brightness-110 active:scale-95 transition-all crimson-glow flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed border-none shadow-lg cursor-pointer"
                    >
                        {isSubmitting || createProposalMutation.isPending ? 'Publishing…' : 'Post Proposal'}
                    </button>
                    <button
                        type="button"
                        onClick={returnToProposals}
                        aria-label="Close proposal creator"
                        title="Close and return to proposals"
                        className="p-3 rounded-xl border border-border bg-card text-text-secondary hover:text-text-primary hover:border-primary-container/40 transition-all cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* 📋 Left Column Content Block Shell */}
                <div className="lg:col-span-8">
                    <div className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-6 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary-container/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

                        <form onSubmit={handleSubmit} className="space-y-6 text-left">
                            <div className="flex items-center gap-3 pb-3 border-b border-border select-none">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">01</span>
                                <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                    <Building2 className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm sm:text-base tracking-wide text-foreground">
                                        Co-Op Concept
                                    </h3>
                                    <p className="text-sm text-foreground/80 leading-relaxed">
                                        Name the enterprise, describe the model, and set the category.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">Proposal Title *</label>
                                <input
                                    name="title"
                                    value={formData.title}
                                    onChange={handleInputChange}
                                    className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-text-primary focus:border-primary focus:outline-none transition-all text-sm font-medium"
                                    placeholder="e.g. District Solar Hydro-Grid"
                                    type="text"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">Detailed Description *</label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleInputChange}
                                    className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-text-primary focus:border-primary focus:outline-none transition-all text-lg placeholder:text-text-secondary/30 min-h-[160px] h-40 resize-none font-normal"
                                    placeholder="Provide a detailed breakdown of your vision, the problem it solves, and how the community stands to gain..."
                                    required
                                ></textarea>
                            </div>

                            <div className="space-y-2 pb-4 border-b border-border">
                                <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">Community Need</label>
                                <textarea
                                    name="communityNeed"
                                    value={formData.communityNeed}
                                    onChange={handleInputChange}
                                    className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-text-primary focus:border-primary focus:outline-none transition-all text-sm placeholder:text-text-secondary/30 min-h-[96px] resize-none font-normal"
                                    placeholder="What local gap does this close? Who benefits, and what happens if nothing changes?"
                                    rows={3}
                                />
                            </div>

                            <div className="flex items-center gap-3 pb-3 border-b border-border select-none">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">02</span>
                                <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                    <MapPin className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm sm:text-base tracking-wide text-foreground">
                                        Location &amp; Constituencies
                                    </h3>
                                    <p className="text-sm text-foreground/80 leading-relaxed">
                                        Choose the category and target area for this proposal.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div className="space-y-2">
                                    <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">Category *</label>
                                    <div className="relative group">
                                        <select
                                            name="category"
                                            value={formData.category}
                                            onChange={handleInputChange}
                                            className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 text-text-primary focus:border-primary focus:outline-none transition-all text-sm appearance-none cursor-pointer outline-none font-medium pr-10"
                                        >
                                            {CATEGORIES.map(cat => <option key={cat} value={cat} className="bg-card text-text-primary">{cat}</option>)}
                                        </select>
                                        <ChevronDown className="w-4 h-4 text-text-secondary absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none group-focus-within:text-primary-container" />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">Target Location *</label>
                                    <div className="relative group">
                                        <input
                                            name="location"
                                            value={formData.location}
                                            onChange={handleInputChange}
                                            className="w-full bg-surface-container-low border border-border rounded-xl px-4 py-3 pl-10 text-text-primary focus:border-primary focus:outline-none transition-all text-sm font-medium"
                                            placeholder="e.g. District 4, Haven City"
                                            type="text"
                                        />
                                        <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary/40 pointer-events-none group-focus-within:text-primary-container" />
                                    </div>
                                </div>
                            </div>

                            {localJurisdictions.items.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {localJurisdictions.items.map((item) => (
                                        <span
                                            key={item.key}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-primary-container/25 bg-primary-container/10 px-2.5 py-1 text-[10px] font-bold text-primary-container"
                                        >
                                            <Users className="w-3 h-3" />
                                            <span className="opacity-60 uppercase tracking-wider font-mono">{item.label}</span>
                                            <span>{item.value}</span>
                                        </span>
                                    ))}
                                </div>
                            )}
                            {/* 🧠 STRATEGIC METADATA PANELS (Gap 2: proposal intake completeness) */}
                            <div className="space-y-4 pt-4 border-t border-border font-sans">
                                <div className="flex items-center gap-3 text-text-primary">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">03</span>
                                    <div className="w-8 h-8 rounded-lg bg-primary-container/10 text-primary-container flex items-center justify-center shrink-0">
                                        <Target className="w-4 h-4" />
                                    </div>
                                    <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground">Strategic Metadata</h4>
                                </div>
                                <p className="text-sm text-foreground/80 leading-relaxed">
                                    These blocks render directly on your proposal detail page. Clear strategy, needs,
                                    milestones, and governance details dramatically increase community backing.
                                </p>

                                <div className="space-y-2 font-sans">
                                    <label htmlFor="implementation_strategy" className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">
                                        Implementation Strategy
                                    </label>
                                    <textarea
                                        id="implementation_strategy"
                                        name="implementation_strategy"
                                        value={formData.implementationStrategy}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, implementationStrategy: e.target.value }))}
                                        className="w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary dark:text-white focus:border-primary focus:outline-none transition-all text-sm placeholder:text-text-secondary/30 min-h-[110px] resize-none font-normal"
                                        placeholder="How will this venture actually be rolled out? Detail deployment phases, partners, and governance..."
                                        rows={4}
                                    />
                                </div>

                                <div className="space-y-2 font-sans">
                                    <label htmlFor="looking_for" className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">
                                        Looking For
                                    </label>
                                    <textarea
                                        id="looking_for"
                                        name="looking_for"
                                        value={formData.lookingFor}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, lookingFor: e.target.value }))}
                                        className="w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary dark:text-white focus:border-primary focus:outline-none transition-all text-sm placeholder:text-text-secondary/30 min-h-[90px] resize-none font-normal"
                                        placeholder="Cooperative farm partners, licensed electrician, seed capital, legal advisor..."
                                        rows={3}
                                    />
                                    <p className="text-sm text-foreground/80 leading-relaxed/60 font-mono">Comma separated values become visible role badges.</p>
                                </div>

                                <div className="space-y-2 font-sans">
                                    <label htmlFor="project_milestones" className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">
                                        Project Milestones
                                    </label>
                                    <textarea
                                        id="project_milestones"
                                        name="project_milestones"
                                        value={formData.projectMilestones}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, projectMilestones: e.target.value }))}
                                        className="w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary dark:text-white focus:border-primary focus:outline-none transition-all text-sm placeholder:text-text-secondary/30 min-h-[90px] resize-none font-normal"
                                        placeholder="Q1 Node Setup, Q2 Launch, Q3 Member Assembly..."
                                        rows={3}
                                    />
                                </div>

                                <div className="space-y-2 font-sans">
                                    <label htmlFor="cooperative_model" className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">
                                        Cooperative Model
                                    </label>
                                    <textarea
                                        id="cooperative_model"
                                        name="cooperative_model"
                                        value={formData.cooperativeModel}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, cooperativeModel: e.target.value }))}
                                        className="w-full bg-background border border-input rounded-xl px-4 py-3 text-text-primary dark:text-white focus:border-primary focus:outline-none transition-all text-sm placeholder:text-text-secondary/30 min-h-[90px] resize-none font-normal"
                                        placeholder="Equal equity share model, one-member-one-vote governance, surplus redistribution rules..."
                                        rows={3}
                                    />
                                </div>
                            </div>

                            {/* Governance & Endorsement Thresholds */}
                            <div className="space-y-4 pt-4 border-t border-border select-none font-sans">
                                <div className="flex items-center gap-3 text-text-primary">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-white text-[11px] font-black font-mono shrink-0">04</span>
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container/10 text-primary-container shrink-0">
                                        <Landmark className="w-4 h-4" />
                                    </span>
                                    <h4 className="font-bold text-sm sm:text-base tracking-wide text-foreground">
                                        Target Support Threshold &amp; Governance
                                    </h4>
                                </div>
                                <p className="text-sm text-foreground/80 leading-relaxed">
                                    Proposals advance when neighbors endorse them. Set a realistic quorum and describe how members make decisions.
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end font-sans">
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-1 text-xs sm:text-sm font-semibold tracking-wide text-foreground whitespace-nowrap">
                                            Target Support Threshold <span className="text-primary-container">*</span>
                                        </label>
                                        <div className="relative group">
                                            <input
                                                name="endorsementThreshold"
                                                value={formData.endorsementThreshold}
                                                onChange={handleInputChange}
                                                className="h-11 w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none bg-background border border-input rounded-xl pl-4 pr-24 text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-all"
                                                placeholder="e.g. 25"
                                                type="number"
                                                min="1"
                                                required
                                            />
                                            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                                                neighbors
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground whitespace-nowrap block">
                                            Ownership Model
                                        </label>
                                        <select
                                            name="governanceModel"
                                            value={formData.governanceModel}
                                            onChange={handleInputChange}
                                            className="h-11 w-full bg-background border border-input rounded-xl px-4 text-sm font-semibold text-foreground focus:border-primary focus:outline-none transition-all cursor-pointer"
                                        >
                                            <option>One member, one vote</option>
                                            <option>Worker-owned co-operative</option>
                                            <option>Community land trust</option>
                                            <option>Multi-stakeholder co-op</option>
                                            <option>Neighborhood association</option>
                                        </select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground whitespace-nowrap block">
                                            Decision Model
                                        </label>
                                        <select
                                            name="decisionModel"
                                            value={formData.decisionModel}
                                            onChange={handleInputChange}
                                            className="h-11 w-full bg-background border border-input rounded-xl px-4 text-sm font-semibold text-foreground focus:border-primary focus:outline-none transition-all cursor-pointer"
                                        >
                                            <option>Consensus with quorum</option>
                                            <option>Supermajority (two-thirds)</option>
                                            <option>Simple majority</option>
                                            <option>Delegated assembly</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
                {/* 📊 Right Column: Context/Collaboration Information Sidebar */}
                <aside className="lg:col-span-4 space-y-6">

                    {/* Proposal Image Upload & Preview Card */}
                    <section className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-4 text-left">
                        <div className="flex items-center justify-between">
                            <h3 className="font-headline-md text-sm font-bold uppercase tracking-wider text-text-primary dark:text-white font-mono select-none">
                                Proposal Image
                            </h3>
                            <span className="text-[11px] font-mono font-bold text-primary-container uppercase px-2 py-0.5 rounded bg-primary-container/10 border border-primary-container/20">
                                Banner
                            </span>
                        </div>

                        <div className="aspect-video w-full relative rounded-xl overflow-hidden bg-black/40 border border-black/10 dark:border-white/5">
                            <ImageUploader
                                inputTestId="proposal-image-input"
                                mode="banner"
                                aspectRatio={16 / 9}
                                value={formData.image}
                                onChange={(newImage) => setFormData((prev) => ({ ...prev, image: newImage }))}
                                onImageRemove={() => setFormData((prev) => ({ ...prev, image: '' }))}
                                label="Upload Proposal Image"
                                description="Recommended 16:9 banner. Drag & drop or select an image file."
                            />
                        </div>

                        <div className="space-y-1.5 pt-2">
                            <label className="text-xs sm:text-sm font-semibold tracking-wide text-foreground block select-none">
                                Or enter Image URL directly
                            </label>
                            <input
                                name="image"
                                value={formData.image && formData.image.startsWith('data:') ? '[Cropped Upload Image]' : (formData.image || '')}
                                onChange={(e) => setFormData((prev) => ({ ...prev, image: e.target.value }))}
                                placeholder="https://example.com/proposal-photo.jpg"
                                type="text"
                                className="w-full bg-background border border-input rounded-xl px-4 py-2.5 text-text-primary dark:text-white text-xs focus:border-primary focus:outline-none transition-all font-mono"
                            />
                        </div>
                    </section>

                    {/* Visual Strategy Layout Card */}
                    <div className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 overflow-hidden group text-left select-none animate-in fade-in duration-200">
                        <div className="relative h-44 w-full bg-black/40 overflow-hidden border-b border-white/5">
                            <img
                                alt="Strategy Preview"
                                // 🚀 THE ORB SECURITY FIX: Bypasses network request blocking with an integrated local data URI string vector
                                src='data:image/svg+xml;utf8,<svg xmlns="http://w3.org" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" fill="%231a1a1c"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="8" fill="%23444">STRATEGY_PREVIEW</text></svg>'
                                crossOrigin="anonymous"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-40"
                                onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://w3.org" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" fill="%231a1a1c"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="8" fill="%23e53e3e">ACCESS_BLOCKED</text></svg>';
                                }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] to-transparent opacity-90"></div>
                        </div>
                        <div className="p-5 space-y-2">
                            <h3 className="font-bold text-md uppercase tracking-wider text-primary-container font-mono">Proposal Clarity</h3>
                            <p className="text-md text-text-secondary leading-relaxed font-sans">
                                Show exactly how neighbors will govern the co-op, who owns it, and how endorsement quorum unlocks the next step.
                            </p>
                        </div>
                    </div>

                    {/* Collaboration Highlights Checklist Panel */}
                    <div className="bg-primary-container/[0.02] border border-primary-container/10 rounded-2xl p-6 relative overflow-hidden text-left select-none">
                        <div className="absolute -top-10 -right-10 w-32 h-32 bg-primary-container/5 blur-xl rounded-full pointer-events-none"></div>
                        <div className="flex items-center gap-2.5 mb-5 text-text-secondary font-mono">
                            <span className="material-symbols-outlined text-sm">hub</span>
                            <h3 className="text-sm sm:text-base font-bold tracking-wide text-foreground">Collaboration Features</h3>
                        </div>

                        <ul className="space-y-4 font-sans">
                            <li className="flex gap-3 items-start">
                                <span className="material-symbols-outlined text-primary-container text-base shrink-0 mt-0.5">visibility</span>
                                <div>
                                    <p className="font-bold text-md text-text-primary uppercase tracking-wide font-mono">Global Visibility</p>
                                    <p className="text-md text-text-secondary leading-relaxed mt-0.5">
                                        Your proposal is indexed across all Kollective nodes for maximized exposure.
                                    </p>
                                </div>
                            </li>
                            <li className="flex gap-3 items-start">
                                <span className="material-symbols-outlined text-primary-container text-base shrink-0 mt-0.5">groups</span>
                                <div>
                                    <p className="font-bold text-md text-text-primary uppercase tracking-wide font-mono">Syndicate Matching</p>
                                    <p className="text-md text-text-secondary leading-relaxed mt-0.5">
                                        Matches your proposal with active syndicates searching for matching categories.
                                    </p>
                                </div>
                            </li>
                            <li className="flex gap-3 items-start">
                                <span className="material-symbols-outlined text-primary-container text-base shrink-0 mt-0.5">contract</span>
                                <div>
                                    <p className="font-bold text-md text-text-primary uppercase tracking-wide font-mono">Neighbor Endorsements</p>
                                    <p className="text-md text-text-secondary leading-relaxed mt-0.5">
                                        One-click endorsements show visible community support and unlock assembly review.
                                    </p>
                                </div>
                            </li>
                        </ul>
                    </div>

                    {/* Priority Idea Suggestions Card Module Banner */}
                    <div className="p-5 rounded-2xl bg-gradient-to-b from-amber-500/10 to-primary-container/5 border border-amber-500/20 space-y-4 text-left select-none">
                        <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider font-mono">
                            <span className="material-symbols-outlined text-base">rocket_launch</span>
                            <span>Priority Anti-Monopoly Ideas</span>
                        </div>
                        <div className="space-y-1">
                            <h4 className="font-bold dark:text-white text-md uppercase tracking-wider font-mono">Needed Community Proposals</h4>
                            <p className="text-md text-text-secondary leading-relaxed font-sans">
                                We strongly encourage proposals that establish people-centered alternatives to corporate giants:
                            </p>
                        </div>
                        <ul className="space-y-2 text-md text-text-secondary font-mono">
                            <li className="flex items-start gap-2.5 dark:bg-[#0d1117] p-3 rounded-xl border border-white/5">
                                <span className="material-symbols-outlined text-primary-container text-sm shrink-0 mt-0.5">local_cafe</span>
                                <div className="font-sans text-left">
                                    <strong className="dark:text-white block font-bold text-lg font-mono uppercase tracking-wide">Coffee Shops & Eateries</strong>
                                    <span className="text-text-secondary text-md mt-0.5 block leading-relaxed">Displace corporate chains like Starbucks, McDonald's & Wendy's with local co-ops & fair-wage diners.</span>
                                </div>
                            </li>
                            <li className="flex items-start gap-2.5 dark:bg-[#0d1117] p-3 rounded-xl border border-white/5">
                                <span className="material-symbols-outlined text-emerald-400 text-sm shrink-0 mt-0.5">medical_services</span>
                                <div className="font-sans text-left">
                                    <strong className="dark:text-white block font-bold text-lg font-mono uppercase tracking-wide">Low-Cost Medical & Clinics</strong>
                                    <span className="text-text-secondary text-md mt-0.5 block leading-relaxed">Create people-pro, low-margin health centers & pharmacies to beat monopolies like CVS & Walgreens.</span>
                                </div>
                            </li>
                        </ul>
                    </div>

                    {/* Proposal Guidelines Checklist */}
                    <div className="bg-card border border-border rounded-2xl shadow-none dark:shadow-sm hover:border-primary/40 dark:hover:shadow-md transition-all duration-200 p-5 sm:p-6 space-y-4 text-left select-none font-sans">
                        <div className="flex items-center justify-between font-mono">
                            <h4 className="text-sm sm:text-base font-bold tracking-wide text-foreground">Proposal Guidelines</h4>
                            <span className="material-symbols-outlined text-text-secondary text-base">info</span>
                        </div>
                        <div className="space-y-2.5 text-sm text-foreground/80 leading-relaxed leading-relaxed">
                            <div className="flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-container shrink-0 mt-1.5"></span>
                                <span>Define target outcomes and timeline metrics clearly.</span>
                            </div>
                            <div className="flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-container shrink-0 mt-1.5"></span>
                                <span>Specify transparent, peer-verifiable return mechanics.</span>
                            </div>
                            <div className="flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-container shrink-0 mt-1.5"></span>
                                <span>Highlight eco-social community value and people-first democratic structure.</span>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}
