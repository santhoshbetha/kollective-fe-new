// src/pages/businesses/BusinessDetailsPage.jsx
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBusinessDetailsQuery } from '../../features/businesses/useBusinessesFeature';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { useDirectMessageStore } from '../../store/useDirectMessageStore';
import { UserHoverCard } from '../../components/accounts/UserHoverCard';
import {
    ArrowLeft, Loader2, AlertCircle, CheckCircle2,
    Heart, Share2, MapPin, Phone, Mail, Globe, Clock,
    Calendar, Users, Building2, Edit3, X, Copy, Check,
    ExternalLink, Maximize2, MessageSquare, Image as ImageIcon
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { EntityCoverFallback, hasEntityCover } from '../../utils/entityCovers';
import { shareEntity } from '../../utils/entityShare';

const CATEGORY_LABELS = {
    food_beverage: 'Food & Beverage',
    sustainable_energy: 'Sustainable Energy',
    healthcare: 'Healthcare',
    agriculture: 'Agriculture',
    infrastructure: 'Infrastructure',
    cooperative: 'Cooperative',
    technology: 'Technology',
    retail: 'Retail',
    services: 'Services',
    manufacturing: 'Manufacturing',
    construction: 'Construction',
    education: 'Education',
    online: 'Online',
    other: 'Other',
};

function formatCategoryLabel(value) {
    if (!value) return 'Local Business';
    const key = String(value).toLowerCase();
    if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
    return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const BusinessDetailsPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const currentUser = useAuthStore((state) => state.user);

    const { business, businessLoading, businessError } = useBusinessDetailsQuery(id);

    const [activeSubTab, setActiveSubTab] = useState('about');
    const [imgError, setImgError] = useState(false);
    const [selectedPreviewImage, setSelectedPreviewImage] = useState(null);
    const [isContactModalOpen, setIsContactModalOpen] = useState(false);
    const [copiedField, setCopiedField] = useState(null);
    const [toastMessage, setToastMessage] = useState(null);

    const triggerToast = (msg, type = 'info') => {
        setToastMessage({ msg, type });
        setTimeout(() => setToastMessage(null), 3000);
    };

    const copyToClipboard = async (text, fieldName) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(fieldName);
            setTimeout(() => setCopiedField(null), 2000);
        } catch (err) {
            console.error('Clipboard copy failed:', err);
        }
    };

    if (businessLoading) {
        return (
            <div className="pt-32 px-4 text-center flex flex-col items-center justify-center gap-4 font-sans select-none animate-in fade-in duration-200">
                <Loader2 className="w-8 h-8 rounded-full text-primary-container animate-spin shrink-0" />
                <p className="text-text-secondary text-sm font-black uppercase tracking-widest font-mono opacity-60">
                    Loading enterprise specifications...
                </p>
            </div>
        );
    }

    if (businessError || !business) {
        return (
            <div className="pt-32 px-4 text-center font-sans max-w-md mx-auto animate-in zoom-in-95 duration-200">
                <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
                <h2 className="text-xl font-black text-text-primary dark:text-white tracking-tight mb-2">Business Node Empty</h2>
                <p className="text-text-secondary text-sm font-medium leading-relaxed mb-6">
                    The requested local enterprise registry map could not be verified or has been safely un-listed from the network.
                </p>
                <button
                    onClick={() => navigate('/businesses')}
                    className="w-full py-3 bg-primary-container text-white font-black rounded-xl text-xs uppercase tracking-wider font-mono outline-none shadow-md border-none cursor-pointer hover:brightness-105 transition-all active:scale-95"
                >
                    Return to Directory
                </button>
            </div>
        );
    }

    // Safe Fallback Extraction Gate mappings for incoming database object parameters
    const ownerHandle = business.owner_name || (typeof business.owner === 'string' ? business.owner : business.owner?.username) || 'community_member';
    const ownerAvatar = business.ownerAvatar || (typeof business.owner === 'object' ? business.owner?.avatar_url : null);
    const servicesList = Array.isArray(business.services) && business.services.length > 0
        ? business.services
        : (Array.isArray(business.tags) ? business.tags : []);

    const addressText = business.address || business.contact?.address || 'Local District Coordinates TBA';
    const phoneText = business.phone || business.contact?.phone || 'N/A';
    const emailText = business.email || business.contact?.email || 'N/A';
    const websiteText = business.website || business.contact?.website || 'kollective.social';
    const hoursText = business.hours || business.business_hours || '9:00 AM - 5:00 PM';
    const establishedYear = business.established || business.year_established || 'N/A';
    const employeesCount = business.employees || business.number_of_employees || '1-5';
    const legalStructureText = business.legal_structure || business.legalStructure || 'Cooperative';

    const galleryImages = Array.isArray(business.images) && business.images.length > 0
        ? business.images
        : (Array.isArray(business.gallery) ? business.gallery : []);

    const isOwner = currentUser && (
        String(currentUser.id) === String(business.user_id) ||
        currentUser.username === ownerHandle
    );

    // Cover Image checkpoint
    const coverUrl = business.profile_image_url || business.cover_image_url || business.image;
    const isCoverValid = hasEntityCover(coverUrl) && !imgError;

    const handleShare = async () => {
        const result = await shareEntity({
            title: business.name,
            text: `Check out ${business.name} on Kollective`,
            url: `${window.location.origin}/businesses/${business.id}`
        });
        if (result.shared) triggerToast('Business shared!', 'success');
        else if (result.copied) triggerToast('Business link copied to clipboard!', 'success');
    };

    // Send Message Handler
    const handleSendMessage = () => {
        if (!currentUser) {
            triggerToast('Please log in to message this business operator.', 'error');
            return;
        }

        if (isOwner) {
            triggerToast('You are the registered operator of this enterprise.', 'info');
            return;
        }

        useDirectMessageStore.getState().openDM({
            id: business.user_id,
            username: ownerHandle,
            name: ownerHandle,
            avatar: ownerAvatar
        });
    };

    return (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 font-sans">
            {/* Transient Toast Notification */}
            {toastMessage && (
                <div className={cn(
                    "fixed top-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-2xl text-xs font-mono font-bold flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200 border",
                    toastMessage.type === 'error'
                        ? "bg-rose-950/95 text-rose-200 border-rose-500/30"
                        : "bg-surface-container-high text-text-primary border-primary-container/30"
                )}>
                    {toastMessage.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-400" /> : <CheckCircle2 className="w-4 h-4 text-primary-container" />}
                    <span>{toastMessage.msg}</span>
                </div>
            )}

            {/* Back Link & Action Row */}
            <div className="flex items-center justify-between gap-4 mb-6">
                <button
                    onClick={() => navigate('/businesses')}
                    className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary font-black text-xs font-mono uppercase tracking-wider transition-colors bg-transparent border-none cursor-pointer outline-none select-none group"
                >
                    <ArrowLeft className="w-4 h-4 stroke-[2.5px] transition-transform group-hover:-translate-x-1" />
                    <span>Back to Businesses</span>
                </button>

                {isOwner && (
                    <button
                        onClick={() => navigate(`/businesses/${id}/edit`)}
                        data-testid="edit-business-top-btn"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-white font-mono text-xs uppercase font-bold tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-md cursor-pointer border-none"
                    >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Business</span>
                    </button>
                )}
            </div>

            {/* Hero Section Banner Layout Block */}
            <div className="relative w-full h-[260px] md:h-[400px] rounded-3xl overflow-hidden mb-8 border border-black/10 dark:border-white/10 group shadow-2xl bg-black/[0.02] dark:bg-surface-container select-none">
                {isCoverValid ? (
                    <img
                        alt={business.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.015]"
                        src={coverUrl}
                        onError={() => setImgError(true)}
                    />
                ) : (
                    <EntityCoverFallback
                        category={business.category === 'other' ? (business.custom_category || business.metadata?.custom_category) : business.category}
                        title={business.name}
                        kind="business"
                    />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 pointer-events-none"></div>

                <div className="absolute top-6 left-6 font-mono text-xs uppercase font-black tracking-widest shadow-2xl flex items-center gap-2">
                    {business.verified && (
                        <span className="bg-primary-container text-white px-4 py-2 rounded-full flex items-center gap-1.5 border border-white/10 shadow-lg">
                            <CheckCircle2 className="w-4 h-4 stroke-[2.5px]" />
                            <span>Verified Business</span>
                        </span>
                    )}
                </div>

                <div className="absolute bottom-6 right-6 flex items-center gap-3 shadow-2xl">
                    {isOwner && (
                        <button
                            onClick={() => navigate(`/businesses/${id}/edit`)}
                            data-testid="edit-business-hero-btn"
                            className="bg-primary-container text-white font-mono text-xs uppercase font-black tracking-wider px-4 py-3 rounded-full flex items-center gap-2 shadow-xl hover:brightness-110 active:scale-95 transition-all border-none cursor-pointer"
                        >
                            <Edit3 className="w-4 h-4" />
                            <span className="hidden sm:inline">Edit Details</span>
                        </button>
                    )}
                    <button
                        onClick={() => triggerToast('Added enterprise to system bookmarks!', 'info')}
                        className="bg-black/60 backdrop-blur-md hover:bg-neutral-900 border border-white/10 p-3 rounded-full transition-colors shadow-xl text-white outline-none cursor-pointer"
                        title="Bookmark Enterprise Node"
                    >
                        <Heart className="w-5 h-5 fill-current" />
                    </button>
                    <button
                        onClick={handleShare}
                        className="bg-black/60 backdrop-blur-md hover:bg-neutral-900 border border-white/10 p-3 rounded-full transition-colors shadow-xl text-white outline-none cursor-pointer"
                        title="Share Business"
                    >
                        <Share2 className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column Description Details */}
                <div className="lg:col-span-8 space-y-6">
                    <div className="bg-white dark:bg-[#141414] rounded-3xl p-6 sm:p-8 border border-black/10 dark:border-white/5 relative overflow-hidden text-left shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                            <h1 className="text-3xl font-black text-text-primary dark:text-white tracking-tight">
                                {business.name}
                            </h1>
                            {isOwner && (
                                <button
                                    onClick={() => navigate(`/businesses/${id}/edit`)}
                                    data-testid="edit-business-btn"
                                    className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-container/10 hover:bg-primary-container/20 text-primary-container font-mono text-xs font-bold transition-all border border-primary-container/20 cursor-pointer"
                                >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                </button>
                            )}
                        </div>

                        {/* Category & Owner Indicators (Cleaned of reviews) */}
                        <div className="flex flex-wrap items-center gap-3 mb-6">
                            <span className="px-3.5 py-1 rounded-full bg-primary-container/10 text-primary-container text-xs font-bold font-mono uppercase tracking-wider border border-primary-container/20">
                                {business.category === 'other' && (business.custom_category || business.metadata?.custom_category)
                                    ? (business.custom_category || business.metadata?.custom_category)
                                    : formatCategoryLabel(business.category)}
                            </span>
                            {business.sub_category && (
                                <span className="px-3 py-1 rounded-full bg-black/5 dark:bg-white/5 text-text-secondary text-xs font-semibold font-mono capitalize">
                                    {business.sub_category.replace(/_/g, ' ')}
                                </span>
                            )}
                            <div className="w-1.5 h-1.5 bg-black/10 dark:bg-white/10 rounded-full" />
                            <UserHoverCard author={business.owner || business.user || { name: ownerHandle, username: ownerHandle, avatar: ownerAvatar }}>
                                <div className="flex items-center gap-2 cursor-pointer group select-none">
                                    {ownerAvatar ? (
                                        <img className="w-7 h-7 rounded-full object-cover border border-primary/20" src={ownerAvatar} alt="Owner" />
                                    ) : (
                                        <div className="w-7 h-7 rounded-full bg-black/[0.04] dark:bg-white/[0.04] flex items-center justify-center border border-black/10 dark:border-white/10 text-xs uppercase font-black font-mono">
                                            {ownerHandle ? ownerHandle[0] : 'O'}
                                        </div>
                                    )}
                                    <span className="text-xs font-bold text-text-secondary group-hover:text-primary transition-colors">
                                        Owned by <span className="text-text-primary dark:text-white font-black hover:underline">@{ownerHandle}</span>
                                    </span>
                                </div>
                            </UserHoverCard>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-text-secondary text-sm font-semibold select-none">
                            <div className="flex items-start gap-3 min-w-0"><MapPin className="w-4 h-4 text-primary-container shrink-0 mt-0.5" /><span className="break-words">{addressText}</span></div>
                            <div className="flex items-start gap-3"><Phone className="w-4 h-4 text-primary-container shrink-0 mt-0.5" /><span className="font-mono">{phoneText}</span></div>
                            <div className="flex items-start gap-3"><Mail className="w-4 h-4 text-primary-container shrink-0 mt-0.5" /><a className="hover:text-primary font-mono transition-colors" href={`mailto:${emailText}`}>{emailText}</a></div>
                            <div className="flex items-start gap-3"><Globe className="w-4 h-4 text-primary-container shrink-0 mt-0.5" /><a className="hover:text-primary font-mono transition-colors break-all" href={websiteText.startsWith('http') ? websiteText : `https://${websiteText}`} target="_blank" rel="noreferrer">{websiteText}</a></div>
                            <div className="flex items-start gap-3"><Clock className="w-4 h-4 text-primary-container shrink-0 mt-0.5" /><span>{hoursText}</span></div>
                        </div>
                    </div>

                    {/* Sub Tabs Selection Controls Strip Row (Reviews tab removed) */}
                    <div className="border-b border-black/10 dark:border-white/10 flex gap-8 select-none font-sans font-bold text-base uppercase tracking-wider">
                        {['about', 'services'].map((tab) => (
                            <button
                                key={`sub-tab-btn-${tab}`}
                                onClick={() => setActiveSubTab(tab)}
                                className={cn(
                                    "pb-4 bg-transparent border-none cursor-pointer transition-all outline-none text-xs font-black tracking-widest font-mono",
                                    activeSubTab === tab ? 'text-primary-container border-b-2 border-primary-container' : 'text-text-secondary hover:text-text-primary'
                                )}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-8 pt-2 text-left">
                        {activeSubTab === 'about' && (
                            <section className="space-y-6">
                                <div>
                                    <h3 className="text-lg font-black text-text-primary dark:text-white tracking-tight mb-2">About this business</h3>
                                    <p className="text-sm text-text-secondary font-medium leading-relaxed whitespace-pre-line">
                                        {business.description || 'Verified local business inside the Kollective Directory.'}
                                    </p>
                                </div>

                                {/* Gallery Section with uploaded business images */}
                                <div className="pt-2">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-lg font-black text-text-primary dark:text-white tracking-tight">Gallery</h3>
                                        {isOwner && (
                                            <button
                                                onClick={() => navigate(`/businesses/${id}/edit`)}
                                                className="text-xs font-mono font-bold text-primary-container hover:underline cursor-pointer bg-transparent border-none p-0"
                                            >
                                                Manage Photos &rarr;
                                            </button>
                                        )}
                                    </div>

                                    {galleryImages.length > 0 ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                            {galleryImages.map((imgUrl, idx) => (
                                                <div
                                                    key={`biz-gallery-${idx}`}
                                                    onClick={() => setSelectedPreviewImage(imgUrl)}
                                                    className="group relative rounded-2xl overflow-hidden aspect-square cursor-zoom-in bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/10 shadow-md transition-all hover:shadow-xl"
                                                >
                                                    <img
                                                        alt={`${business.name} gallery ${idx + 1}`}
                                                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                                                        src={imgUrl}
                                                        onError={(e) => {
                                                            e.currentTarget.src = 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?auto=format&fit=crop&w=600&q=80';
                                                        }}
                                                    />
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                        <span className="p-2.5 rounded-full bg-black/60 text-white backdrop-blur-md">
                                                            <Maximize2 className="w-4 h-4" />
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-8 border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl text-center space-y-2">
                                            <ImageIcon className="w-8 h-8 text-text-secondary/40 mx-auto" />
                                            <p className="text-xs text-text-secondary font-mono uppercase tracking-wider font-semibold">
                                                No gallery photos published yet.
                                            </p>
                                            {isOwner && (
                                                <button
                                                    onClick={() => navigate(`/businesses/${id}/edit`)}
                                                    className="text-xs font-mono font-bold text-primary-container hover:underline cursor-pointer bg-transparent border-none mt-2"
                                                >
                                                    Upload photos now
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}

                        {activeSubTab === 'services' && (
                            <section className="space-y-4">
                                <h3 className="text-lg font-black text-text-primary dark:text-white tracking-tight">Services &amp; Offerings</h3>
                                {servicesList.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {servicesList.map((svc, i) => (
                                            <div key={`svc-opt-${i}`} className="bg-black/[0.01] dark:bg-white/[0.01] border border-black/5 dark:border-white/5 p-4 rounded-xl flex items-center gap-3 font-semibold text-sm text-text-primary dark:text-white shadow-inner">
                                                <CheckCircle2 className="w-4 h-4 text-primary-container shrink-0 stroke-[2.5px]" />
                                                <span>{svc}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-text-secondary text-sm font-medium">No specific services listed yet.</p>
                                )}
                            </section>
                        )}
                    </div>
                </div>

                {/* Right Column Bento Widgets Stats Sidebar Panel */}
                <div className="lg:col-span-4 space-y-6 font-sans">
                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4 text-left select-none font-mono uppercase tracking-wider font-bold">
                        <div className="bg-white dark:bg-[#141414] border border-black/10 dark:border-white/5 p-5 rounded-3xl flex flex-col gap-1 shadow-md transition-colors">
                            <div className="flex justify-between items-start mb-2"><Calendar className="w-5 h-5 text-primary-container shrink-0" /><span className="text-[10px] text-text-secondary font-black tracking-widest">Since</span></div>
                            <span className="text-2xl font-black text-text-primary dark:text-white font-sans normal-case tracking-tight">{establishedYear}</span>
                            <span className="text-[10px] text-text-secondary/60 mt-1 font-bold">Established Year</span>
                        </div>
                        <div className="bg-white dark:bg-[#141414] border border-black/10 dark:border-white/5 p-5 rounded-3xl flex flex-col gap-1 shadow-md transition-colors">
                            <div className="flex justify-between items-start mb-2"><Users className="w-5 h-5 text-primary-container shrink-0" /><span className="text-[10px] text-text-secondary font-black tracking-widest">Team</span></div>
                            <span className="text-2xl font-black text-text-primary dark:text-white font-sans normal-case tracking-tight">{employeesCount}</span>
                            <span className="text-[10px] text-text-secondary/60 mt-1 font-bold">Employees range</span>
                        </div>
                        {/* Replaced reviews card with Legal Structure */}
                        <div className="bg-white dark:bg-[#141414] border border-black/10 dark:border-white/5 p-5 rounded-3xl flex flex-col gap-1 shadow-md transition-colors">
                            <div className="flex justify-between items-start mb-2">
                                <Building2 className="w-5 h-5 text-primary-container shrink-0" />
                                <span className="text-[10px] text-text-secondary font-black tracking-widest">Structure</span>
                            </div>
                            <span className="text-xl font-black text-text-primary dark:text-white font-sans normal-case tracking-tight truncate" title={legalStructureText}>
                                {legalStructureText}
                            </span>
                            <span className="text-[10px] text-text-secondary/60 mt-1 font-bold">Legal Structure</span>
                        </div>
                    </div>

                    {/* Quick Actions Panel */}
                    <div className="bg-white dark:bg-[#141414] border border-black/10 dark:border-white/5 p-5 rounded-3xl space-y-4 shadow-xl text-left select-none uppercase font-mono font-bold text-xs tracking-wider">
                        <h4 className="text-sm font-black text-text-primary dark:text-white font-sans normal-case tracking-tight">Quick Actions</h4>
                        <button
                            data-testid="contact-business-btn"
                            onClick={() => setIsContactModalOpen(true)}
                            className="w-full bg-primary-container text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider shadow-md hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-2 border-none outline-none font-mono cursor-pointer crimson-glow"
                        >
                            <Phone className="w-4 h-4 shrink-0" />
                            <span>Contact Business</span>
                        </button>
                        <button
                            data-testid="send-message-btn"
                            onClick={handleSendMessage}
                            disabled={Boolean(isOwner)}
                            className="w-full bg-black/[0.03] dark:bg-[#222] border border-black/10 dark:border-white/10 text-text-primary dark:text-white py-3.5 rounded-2xl font-black text-xs hover:bg-black/5 dark:hover:bg-white/5 transition-all active:scale-95 cursor-pointer outline-none flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <MessageSquare className="w-4 h-4 text-primary-container" />
                            <span>{isOwner ? 'Your Business' : 'Send Message'}</span>
                        </button>
                    </div>

                    <div className="rounded-3xl overflow-hidden h-48 border border-black/10 dark:border-white/5 relative group cursor-pointer shadow-lg select-none">
                        <img alt="Map Location" className="w-full h-full object-cover grayscale opacity-80 group-hover:opacity-100 group-hover:scale-[1.015] transition-all duration-500" src="https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80" />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none shadow-inner"><div className="bg-primary-container p-2.5 rounded-full shadow-lg animate-bounce"><MapPin className="w-5 h-5 text-white stroke-[2.5px]" /></div></div>
                    </div>
                </div>
            </div>

            {/* Interactive Contact Business Modal Dialog */}
            {isContactModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div data-testid="contact-modal" className="bg-white dark:bg-[#141414] border border-black/10 dark:border-white/10 rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl relative text-left font-sans">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 font-mono">
                                <Phone className="w-5 h-5 text-primary-container" />
                                <h3 className="text-base font-black uppercase tracking-wider text-text-primary dark:text-white">
                                    Contact {business.name}
                                </h3>
                            </div>
                            <button
                                onClick={() => setIsContactModalOpen(false)}
                                className="p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer bg-transparent border-none"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            {/* Phone */}
                            <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5 space-y-1">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-text-secondary block">Phone</span>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-sm font-bold text-text-primary dark:text-white">{phoneText}</span>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => copyToClipboard(phoneText, 'phone')}
                                            className="px-2.5 py-1 text-xs rounded-lg border border-black/10 dark:border-white/10 text-text-secondary hover:text-text-primary transition-all font-mono cursor-pointer bg-transparent flex items-center gap-1"
                                            title="Copy Phone"
                                        >
                                            {copiedField === 'phone' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                            <span>{copiedField === 'phone' ? 'Copied' : 'Copy'}</span>
                                        </button>
                                        {phoneText !== 'N/A' && (
                                            <a
                                                href={`tel:${phoneText}`}
                                                className="px-3 py-1 bg-primary-container text-white text-xs font-mono font-bold rounded-lg hover:brightness-110 transition-all no-underline flex items-center gap-1"
                                            >
                                                <Phone className="w-3 h-3" />
                                                <span>Call</span>
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Email */}
                            <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5 space-y-1">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-text-secondary block">Email</span>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-bold text-text-primary dark:text-white truncate max-w-[200px]" title={emailText}>{emailText}</span>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => copyToClipboard(emailText, 'email')}
                                            className="px-2.5 py-1 text-xs rounded-lg border border-black/10 dark:border-white/10 text-text-secondary hover:text-text-primary transition-all font-mono cursor-pointer bg-transparent flex items-center gap-1"
                                            title="Copy Email"
                                        >
                                            {copiedField === 'email' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                            <span>{copiedField === 'email' ? 'Copied' : 'Copy'}</span>
                                        </button>
                                        {emailText !== 'N/A' && (
                                            <a
                                                href={`mailto:${emailText}`}
                                                className="px-3 py-1 bg-primary-container text-white text-xs font-mono font-bold rounded-lg hover:brightness-110 transition-all no-underline flex items-center gap-1"
                                            >
                                                <Mail className="w-3 h-3" />
                                                <span>Email</span>
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Website */}
                            <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5 space-y-1">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-text-secondary block">Website</span>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-bold text-text-primary dark:text-white truncate max-w-[200px]" title={websiteText}>{websiteText}</span>
                                    <a
                                        href={websiteText.startsWith('http') ? websiteText : `https://${websiteText}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-3 py-1 bg-black/10 dark:bg-white/10 text-text-primary dark:text-white text-xs font-mono font-bold rounded-lg hover:bg-black/20 dark:hover:bg-white/20 transition-all no-underline flex items-center gap-1"
                                    >
                                        <ExternalLink className="w-3 h-3" />
                                        <span>Visit</span>
                                    </a>
                                </div>
                            </div>

                            {/* Address */}
                            <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5 space-y-1">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-text-secondary block">Location Coordinates</span>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-text-primary dark:text-white truncate max-w-[200px]" title={addressText}>{addressText}</span>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => copyToClipboard(addressText, 'address')}
                                            className="px-2.5 py-1 text-xs rounded-lg border border-black/10 dark:border-white/10 text-text-secondary hover:text-text-primary transition-all font-mono cursor-pointer bg-transparent flex items-center gap-1"
                                            title="Copy Address"
                                        >
                                            {copiedField === 'address' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                            <span>{copiedField === 'address' ? 'Copied' : 'Copy'}</span>
                                        </button>
                                        <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-3 py-1 bg-black/10 dark:bg-white/10 text-text-primary dark:text-white text-xs font-mono font-bold rounded-lg hover:bg-black/20 dark:hover:bg-white/20 transition-all no-underline flex items-center gap-1"
                                        >
                                            <MapPin className="w-3 h-3" />
                                            <span>Map</span>
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={() => setIsContactModalOpen(false)}
                            className="w-full py-3 bg-black/[0.03] dark:bg-white/[0.05] hover:bg-black/10 dark:hover:bg-white/10 text-text-primary dark:text-white font-mono text-xs uppercase font-bold rounded-xl transition-all cursor-pointer border-none"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Lightbox / Fullscreen Image Preview Modal */}
            {selectedPreviewImage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
                    onClick={() => setSelectedPreviewImage(null)}
                >
                    <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-white/10 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <button
                            onClick={() => setSelectedPreviewImage(null)}
                            className="absolute top-4 right-4 z-10 p-3 rounded-full bg-black/60 text-white hover:bg-black/90 transition-colors cursor-pointer border-none shadow-lg"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <img
                            src={selectedPreviewImage}
                            alt="Gallery Preview"
                            className="w-full h-full max-h-[85vh] object-contain select-none"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusinessDetailsPage;
