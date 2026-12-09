// src/components/CreatePostForm.jsx
import { useState, useEffect, useRef } from 'react';

const URL_REGEX = /(https?:\/\/[^\s]+)/g;
import { EmojiSelector } from '../EmojiSelector';
import { PollComposer } from '../../features/polls/PollComposer';
import { useAuthStore } from '../../store/auth/useAuthStore';
import { extractAndMergeHashtags } from '../../utils/tagParser';
import { useMyActiveCampaignsQuery } from '../../features/organize/useOrganizeFeature';
import { apiFetch } from '../../api/apiClient';
import { Globe, MapPin, Flag, Users, Image as ImageIcon, Smile, BarChart3, CheckCircle2, ShieldAlert, Building2, ChevronDown, UserRound } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose, DialogFooter } from '../ui/Dialog';
import { Loader2 } from 'lucide-react';
import { cn } from "@/lib/utils";
import { MediaPreviewGrid } from '../media/MediaPreviewGrid';
import { toast } from 'sonner';

const isVideoFile = (file) => {
    if (!file) return false;
    const videoTypes = ['video/mp4', 'video/quicktime', 'video/webm'];
    const videoExts = ['.mp4', '.mov', '.webm'];
    const name = (file.name || '').toLowerCase();
    const type = (file.type || '').toLowerCase();
    return videoTypes.includes(type) || videoExts.some(ext => name.endsWith(ext));
};

const isVideoAttachment = (att) => {
    if (!att) return false;
    const type = (att.media_type || att.type || att.file?.type || '').toLowerCase();
    const url = (att.url || att.preview || att.file?.name || '').toLowerCase();
    return type.startsWith('video/') || /\.(mp4|mov|webm)($|\?)/i.test(url);
};

const getVideoDuration = (file) => {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        const url = URL.createObjectURL(file);
        video.src = url;
        video.onloadedmetadata = () => {
            URL.revokeObjectURL(url);
            resolve(video.duration || 0);
        };
        video.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(0);
        };
    });
};

export function CreatePostForm({
    user,
    mutation,
    activeTab,
    queryClient,
    setCreatePostOpen,
    onOpenChange,
    showPollComposer,
    setShowPollComposer
}) {
    const activeAccount = useAuthStore((state) => state.activeAccount);
    const memberships = (user?.memberships || []).filter(
        (membership) => membership?.status === 'active' && membership?.organization
    );
    const initialIdentity = activeAccount?.type === 'organization'
        ? String(activeAccount.id)
        : 'personal';

    const [audience, setAudience] = useState('World');
    const [postIdentity, setPostIdentity] = useState(initialIdentity);
    const [selectedCampaignId, setSelectedCampaignId] = useState('');

    useEffect(() => {
        if (activeAccount?.type === 'organization') {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setPostIdentity(String(activeAccount.id));
        } else {
            setPostIdentity('personal');
        }
        setSelectedCampaignId('');
    }, [activeAccount]);

    const selectedOrg =
        postIdentity === 'personal'
            ? null
            : memberships.find((membership) => String(membership.organization.id) === String(postIdentity))?.organization ||
              (activeAccount?.type === 'organization' && String(activeAccount.id) === String(postIdentity) ? activeAccount : null);
    const [showIdentityDropdown, setShowIdentityDropdown] = useState(false);
    const [contentType, setContentType] = useState('post');
    const [postTab, setPostTab] = useState('text');
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');

    const { myActiveCampaigns = [] } = useMyActiveCampaignsQuery(postIdentity);
    const myActiveCampaignIds = new Set((myActiveCampaigns || []).map((campaign) => String(campaign.id)));
    const effectiveSelectedCampaignId =
        selectedCampaignId && myActiveCampaignIds.has(String(selectedCampaignId))
            ? selectedCampaignId
            : '';

    useEffect(() => {
        if (!selectedCampaignId) return;
        const stillEligible = (myActiveCampaigns || []).some(
            (campaign) => String(campaign.id) === String(selectedCampaignId)
        );
        if (!stillEligible) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setSelectedCampaignId('');
        }
    }, [myActiveCampaigns, selectedCampaignId]);

    const [uploadedAttachments, setUploadedAttachments] = useState([]);
    const [isUploading, setIsUploading] = useState(false);
    const [editingAltIndex, setEditingAltIndex] = useState(null);
    const [altDraft, setAltDraft] = useState('');
    const [linkUrl, setLinkUrl] = useState('');

    const [cwText, setCwText] = useState('');
    const [showCwInput, setShowCwInput] = useState(false);
    const [showEmojiDropdown, setShowEmojiDropdown] = useState(false);
    const [showAudienceDropdown, setShowAudienceDropdown] = useState(false);
    const protocolSigned = true;
    const [feedbackModal, setFeedbackModal] = useState(null);

    // 🌐 Real-Time Link Preview Card State Matrices
    const [previewCard, setPreviewCard] = useState(null);
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);
    const [userDismissed, setUserDismissed] = useState(false);
    const lastFetchedUrlRef = useRef(null);

    const [pollOptions, setPollOptions] = useState(['', '']);
    const [pollExpires, setPollExpires] = useState('86400');

    const characterLimit = 500;
    const charsLeft = characterLimit - content.length;
    const hasContent = content.trim() || uploadedAttachments.length > 0 || linkUrl.trim() || Boolean(previewCard);

    const isSubmitDisabled = contentType === 'voice'
        ? (!title.trim() && !hasContent) || charsLeft < 0 || !protocolSigned
        : !hasContent || charsLeft < 0 || !protocolSigned;

    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const audiences = isAuthenticated ? [
        { label: 'World', value: 'World', icon: Globe },
        { label: 'Local', value: 'my_location', icon: MapPin },
        { label: 'State', value: 'State', icon: MapPin },
        { label: 'Country', value: 'Country', icon: Flag },
        { label: 'Followers Only', value: 'Followers Only', icon: Users }
    ] : [
        { label: 'World', value: 'World', icon: Globe },
        { label: 'Country', value: 'Country', icon: Flag }
    ];

    const handleClearPoll = () => {
        setPollOptions(['', '']);
        setPollExpires('86400');
        setShowPollComposer(false);
    };

    // 🌐 Real-Time Debounced OpenGraph Link Detection
    useEffect(() => {
        const matches = content.match(URL_REGEX);
        const detectedUrl = matches ? matches[0] : null;

        if (!detectedUrl) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsLoadingPreview(false);
            setPreviewCard(null);
            setUserDismissed(false);
            lastFetchedUrlRef.current = null;
            return;
        }

        if (userDismissed) return;
        if (detectedUrl === lastFetchedUrlRef.current && previewCard) return;

        // Mount loading skeleton instantly before debounce finishes
        setIsLoadingPreview(true);

        const timer = setTimeout(async () => {
            try {
                const res = await apiFetch('/api/v1/preview_cards/fetch', {
                    method: 'POST',
                    body: JSON.stringify({ url: detectedUrl }),
                });
                const card = res?.preview_card || res;
                if (card && (card.title || card.domain || card.url)) {
                    setPreviewCard(card);
                    lastFetchedUrlRef.current = detectedUrl;
                }
            } catch (err) {
                console.warn('Failed to fetch preview card:', err);
            } finally {
                setIsLoadingPreview(false);
            }
        }, 600);

        return () => clearTimeout(timer);
    }, [content, userDismissed, previewCard]);

    const handleDismissPreview = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        setPreviewCard(null);
        setUserDismissed(true);
        setIsLoadingPreview(false);
    };

    const handleFileChange = async (e) => {
        if (!e.target.files || e.target.files.length === 0) return;
        const incomingFiles = Array.from(e.target.files);
        console.log("[CreatePostForm] handleFileChange files count:", incomingFiles.length);

        const currentHasImage = uploadedAttachments.some(a => !isVideoAttachment(a));
        const currentHasVideo = uploadedAttachments.some(a => isVideoAttachment(a));

        const incomingVideos = incomingFiles.filter(isVideoFile);
        const incomingImages = incomingFiles.filter(f => !isVideoFile(f));

        // Strict Exclusionary Rule (A post can contain Images OR a single Video, never both)
        if (
            (currentHasImage && incomingVideos.length > 0) ||
            (currentHasVideo && incomingImages.length > 0) ||
            (incomingVideos.length > 0 && incomingImages.length > 0)
        ) {
            toast.error("Cannot mix images and video in a single post");
            e.target.value = '';
            return;
        }

        // Maximum of 1 video item per post card
        if (incomingVideos.length > 1 || (currentHasVideo && incomingVideos.length > 0)) {
            toast.error("A post can only contain a single video.");
            e.target.value = '';
            return;
        }

        // Constraints validation for each incoming file
        for (const file of incomingFiles) {
            // Max File Size: Hard capped at 300MB
            if (file.size > 300 * 1024 * 1024) {
                toast.error("File size exceeds the 300MB structural threshold");
                e.target.value = '';
                return;
            }

            if (isVideoFile(file)) {
                // Allowed Formats: .mp4, .mov, and .webm
                const name = (file.name || '').toLowerCase();
                const type = (file.type || '').toLowerCase();
                const validFormats = ['.mp4', '.mov', '.webm'];
                const validMimes = ['video/mp4', 'video/quicktime', 'video/webm'];
                const isFormatValid = validFormats.some(ext => name.endsWith(ext)) || validMimes.includes(type);
                if (!isFormatValid) {
                    toast.error("Unsupported video format. Allowed formats: .mp4, .mov, .webm");
                    e.target.value = '';
                    return;
                }

                // Max Duration: Hard capped at 140 seconds
                const duration = await getVideoDuration(file);
                if (duration > 140) {
                    toast.error("Video duration cannot exceed 140 seconds.");
                    e.target.value = '';
                    return;
                }
            }
        }

        const files = incomingFiles.slice(0, 4 - uploadedAttachments.length);
        if (files.length === 0) {
            e.target.value = '';
            return;
        }

        setIsUploading(true);
        setPostTab(incomingVideos.length > 0 ? 'video' : 'image');

        // Create local preview items immediately for snappy UX
        const initialPreviews = files.map((file) => ({
            id: null,
            preview: URL.createObjectURL(file),
            url: null,
            alt: '',
            focal_x: 0,
            focal_y: 0,
            isUploading: true,
            file,
            media_type: file.type || (isVideoFile(file) ? 'video/mp4' : 'image/png')
        }));

        setUploadedAttachments((prev) => [...prev, ...initialPreviews]);

        for (const file of files) {
            try {
                const contentType = file.type || (isVideoFile(file) ? 'video/mp4' : 'image/png');
                const filename = file.name || (isVideoFile(file) ? 'video.mp4' : 'image.png');
                console.log("[CreatePostForm] Requesting presign for:", filename, contentType);
                const presignRes = await apiFetch(`/media/presign?filename=${encodeURIComponent(filename)}&content_type=${encodeURIComponent(contentType)}`);
                console.log("[CreatePostForm] Presign response:", presignRes);
                const uploadUrl = presignRes?.upload_url || presignRes?.data?.upload_url;
                const finalAssetUrl = presignRes?.final_asset_url || presignRes?.data?.final_asset_url;

                if (uploadUrl) {
                    console.log("[CreatePostForm] Uploading to PUT:", uploadUrl);
                    const putRes = await fetch(uploadUrl, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': contentType,
                        },
                        body: file,
                    });
                    console.log("[CreatePostForm] PUT response status:", putRes.status);
                }

                console.log("[CreatePostForm] Registering media at POST /media");
                const mediaRes = await apiFetch('/media', {
                    method: 'POST',
                    body: JSON.stringify({
                        media: {
                            url: finalAssetUrl,
                            media_type: contentType
                        }
                    })
                });
                console.log("[CreatePostForm] POST /media response:", mediaRes);

                const mediaId = mediaRes?.data?.id || mediaRes?.id;

                setUploadedAttachments((prev) =>
                    prev.map((att) =>
                        att.file === file
                            ? {
                                ...att,
                                id: mediaId,
                                url: finalAssetUrl,
                                isUploading: false,
                                media_type: contentType
                            }
                            : att
                    )
                );
            } catch (err) {
                console.error("[CreatePostForm] Failed to upload media:", file.name, err);
                setUploadedAttachments((prev) =>
                    prev.filter((att) => att.file !== file)
                );
            }
        }

        console.log("[CreatePostForm] All files processed. Setting isUploading false.");
        setIsUploading(false);
        e.target.value = '';
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const finalTitle = contentType === 'voice' ? title.trim() : '';
        const finalContent = content.trim();

        const isPollActive = showPollComposer;
        const isPollIncomplete = isPollActive && pollOptions.some(opt => !opt.trim());
        if (isPollIncomplete) {
            alert("Please fill out all poll options before broadcasting.");
            return;
        }

        if (!finalTitle && !hasContent && !isPollActive) return;

        const isOrgMode = postIdentity !== 'personal';
        const activeOrg = isOrgMode ? selectedOrg : null;

        const authorDetails = isOrgMode && activeOrg ? {
            name: activeOrg?.name || activeOrg?.display_name || 'Organization Node',
            handle: activeOrg?.handle || (activeOrg?.username ? `@${activeOrg.username}` : '@org'),
            role: activeOrg?.role || activeAccount?.role || 'Organization',
            verified: true,
            avatar: activeOrg?.avatar || activeOrg?.avatar_url || '/default-org.jpg',
            type: 'organization'
        } : undefined;

        const audienceLower = (audience || 'world').toLowerCase();
        const targetScope =
            audienceLower === 'local' || audienceLower === 'my_location' ? 'local' :
                audienceLower === 'state' ? 'state' :
                    audienceLower === 'country' || audienceLower === 'national' ? 'country' : 'world';

        const visibility = audience === 'Followers Only' ? 'private' : 'public';

        // Inside your handleSubmit method:
        const presetCategoryTags = contentType === 'voice' ? ['#SovereignVoice'] : ['#Kollective'];
        const completeTagsPayloadArray = extractAndMergeHashtags(content, presetCategoryTags);

        mutation.mutate({
            title: finalTitle,
            text: finalContent,
            content: finalContent,
            isVoice: contentType === 'voice',
            category: contentType === 'voice' ? 'voice' : 'post',
            campaign_id: contentType === 'voice' && effectiveSelectedCampaignId ? effectiveSelectedCampaignId : null,
            target_scope: targetScope,
            visibility: visibility,
            organization_id: isOrgMode && activeOrg?.id ? activeOrg.id : undefined,
            tags: completeTagsPayloadArray,
            community: 'General Feed',
            audience: audience,
            focal_x: uploadedAttachments[0]?.focal_x ?? 0.0,
            focal_y: uploadedAttachments[0]?.focal_y ?? 0.0,
            images: uploadedAttachments.map(a => a.url || a.preview).filter(Boolean),
            imageAlts: uploadedAttachments.map(a => a.alt || ''),
            media_ids: uploadedAttachments.map(a => a.id).filter(Boolean),
            media_attachments: uploadedAttachments.map(a => ({
                id: a.id,
                url: a.url || a.preview,
                alt: a.alt || '',
                description: (a.alt || '').trim(),
                focal_x: a.focal_x ?? 0.0,
                focal_y: a.focal_y ?? 0.0
            })),
            link: previewCard?.url || (postTab === 'link' ? linkUrl.trim() : undefined),
            link_url: previewCard?.url || (postTab === 'link' ? linkUrl.trim() : undefined),
            link_preview: previewCard || undefined,
            preview_card: previewCard || undefined,
            preview_card_id: previewCard?.id || undefined,
            link_title: previewCard?.title || undefined,
            link_description: previewCard?.description || undefined,
            link_preview_image: previewCard?.image_url || undefined,
            contentWarning: showCwInput && cwText.trim() ? cwText.trim() : undefined,
            content_warning: showCwInput && cwText.trim() ? cwText.trim() : null,
            spoiler_text: showCwInput && cwText.trim() ? cwText.trim() : null,
            poll: isPollActive ? {
                options: pollOptions.map(opt => opt.trim()),
                expires_in: parseInt(pollExpires, 10)
            } : undefined,
            ...(authorDetails ? {
                author: authorDetails,
                postedBy: { name: user?.name, handle: user?.handle, avatar: user?.avatar }
            } : {})
        }, {
            onSuccess: () => {
                // 1. Clear all post field elements on successful execution 
                setTitle('');
                setContent('');
                setSelectedCampaignId('');
                setUploadedAttachments([]);
                setLinkUrl('');
                setCwText('');
                setShowCwInput(false);
                setPreviewCard(null);
                setUserDismissed(false);
                setIsLoadingPreview(false);
                lastFetchedUrlRef.current = null;
                handleClearPoll();

                // Flush the query engine pipeline cache to render the entry on screen immediately
                queryClient.invalidateQueries({ queryKey: ['timeline', 'home', activeTab] });
                queryClient.invalidateQueries({ queryKey: ['timeline'] });
                queryClient.invalidateQueries({ queryKey: ['profile'] });
                queryClient.invalidateQueries({ queryKey: ['polls'] });

                // Close the composer modal immediately
                if (typeof setCreatePostOpen === 'function') setCreatePostOpen(false);
                if (typeof onOpenChange === 'function') onOpenChange(false);
            },
            onError: (err) => {
                console.error("Failed to create post:", err);
                const errorDetails = err?.data?.message || err?.message || err?.error || "Failed to broadcast post.";
                // Render error popup modal
                setFeedbackModal({
                    type: 'error',
                    title: 'Broadcast Failed',
                    message: errorDetails
                });
            }
        });
    };

    useEffect(() => {
        if (!showIdentityDropdown && !showAudienceDropdown && !showEmojiDropdown) return;

        const handleOutsideClick = (e) => {
            if (showIdentityDropdown && !e.target.closest('.identity-dropdown-container')) {
                setShowIdentityDropdown(false);
            }
            if (showAudienceDropdown && !e.target.closest('.audience-dropdown-container')) {
                setShowAudienceDropdown(false);
            }
            if (showEmojiDropdown && !e.target.closest('.emoji-dropdown-container') && !e.target.closest('.emoji-trigger-btn')) {
                setShowEmojiDropdown(false);
            }
        };

        const timeoutId = setTimeout(() => {
            document.addEventListener('click', handleOutsideClick);
        }, 0);

        return () => {
            clearTimeout(timeoutId);
            document.removeEventListener('click', handleOutsideClick);
        };
    }, [showIdentityDropdown, showAudienceDropdown, showEmojiDropdown]);
    const renderImageGrid = () => {
        if (uploadedAttachments.length === 0) return null;
        return (
            <MediaPreviewGrid
                attachments={uploadedAttachments}
                onFocalChange={(index, coords) => {
                    const att = uploadedAttachments[index];
                    setUploadedAttachments((prev) =>
                        prev.map((item, i) =>
                            i === index
                                ? { ...item, focal_x: coords.x, focal_y: coords.y }
                                : item
                        )
                    );
                    if (att?.id) {
                        apiFetch(`/media/${att.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ focal_x: coords.x, focal_y: coords.y })
                        }).catch((err) => console.error("Failed to sync focal coordinates:", err));
                    }
                }}
                onRemove={(index) => setUploadedAttachments(prev => prev.filter((_, i) => i !== index))}
                onAltClick={(index) => {
                    setEditingAltIndex(index);
                    setAltDraft(uploadedAttachments[index]?.alt || '');
                }}
            />
        );
    };
    return (
        <>
            <form onSubmit={handleSubmit} className="p-6 space-y-5 relative flex flex-col font-sans">
                {/* 🛡️ Context Dropdowns Selector Strip */}
                <div className="flex gap-2 items-center flex-wrap z-30 select-none text-text-primary dark:text-white">
                    <div className="relative identity-dropdown-container">
                        {memberships.length > 0 ? (
                            <button
                                type="button"
                                onClick={() => setShowIdentityDropdown(!showIdentityDropdown)}
                                className={cn(
                                    'flex items-center gap-2 px-3 py-2 rounded-full border text-xs font-bold cursor-pointer transition-all outline-none max-w-[280px]',
                                    selectedOrg
                                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                        : 'border-border bg-card text-text-primary hover:border-primary-container/40'
                                )}
                                aria-haspopup="listbox"
                                aria-expanded={showIdentityDropdown}
                            >
                                {selectedOrg ? <Building2 className="w-3.5 h-3.5 shrink-0" /> : <UserRound className="w-3.5 h-3.5 shrink-0" />}
                                <span className="truncate">
                                    Posting as: <strong>{selectedOrg?.name || selectedOrg?.display_name || user?.display_name || user?.name || user?.username || 'Personal'}</strong>
                                </span>
                                <ChevronDown className={cn('w-3.5 h-3.5 shrink-0 transition-transform', showIdentityDropdown && 'rotate-180')} />
                            </button>
                        ) : (
                            <div className="flex items-center gap-2 px-3 py-2 rounded-full border border-border bg-card text-xs font-bold text-text-primary">
                                <UserRound className="w-3.5 h-3.5 text-primary-container" />
                                <span>Posting as: {user?.display_name || user?.name || user?.username || 'Personal'}</span>
                            </div>
                        )}

                        {memberships.length > 0 && showIdentityDropdown && (
                            <div className="absolute left-0 mt-2 w-72 max-w-[85vw] rounded-xl border border-border bg-card py-1.5 shadow-2xl z-50 text-left text-xs">
                                <div className="px-4 py-2 text-[9px] font-black uppercase tracking-widest text-text-secondary">
                                    Posting identity
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setPostIdentity('personal'); setSelectedCampaignId(''); setShowIdentityDropdown(false); }}
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left bg-transparent border-none cursor-pointer hover:bg-surface-container-low outline-none font-bold text-text-primary"
                                >
                                    <UserRound className="w-4 h-4 text-primary-container shrink-0" />
                                    <span className="min-w-0 flex-1 truncate">{user?.display_name || user?.name || user?.username || 'Personal'}</span>
                                    {postIdentity === 'personal' && <CheckCircle2 className="w-3.5 h-3.5 text-primary-container shrink-0" />}
                                </button>
                                {memberships.map((membership) => {
                                    const org = membership.organization;
                                    const active = String(postIdentity) === String(org.id);
                                    return (
                                        <button
                                            key={org.id}
                                            type="button"
                                            onClick={() => { setPostIdentity(String(org.id)); setSelectedCampaignId(''); setShowIdentityDropdown(false); }}
                                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left bg-transparent border-none cursor-pointer hover:bg-surface-container-low outline-none font-bold text-text-primary"
                                        >
                                            <Building2 className="w-4 h-4 text-amber-500 shrink-0" />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate">{org.name || org.display_name || org.username}</span>
                                                <span className="block text-[10px] font-mono text-text-secondary capitalize">{membership.role || 'member'}</span>
                                            </span>
                                            {active && <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="relative audience-dropdown-container">
                        <button
                            type="button"
                            onClick={() => setShowAudienceDropdown(!showAudienceDropdown)}
                            className="flex items-center gap-2 px-3 py-2 bg-black/[0.02] dark:bg-[#222] border border-black/10 dark:border-white/10 rounded-full text-text-primary dark:text-white text-xs font-bold cursor-pointer transition-colors outline-none"
                        >
                            <span>Audience: {audience}</span>
                        </button>
                        {showAudienceDropdown && (
                            <div className="absolute left-0 mt-2 w-48 bg-white dark:bg-[#111111] border border-black/10 dark:border-white/10 rounded-xl py-1.5 shadow-2xl z-50 text-left font-semibold text-xs text-text-primary dark:text-white">
                                {audiences.map((aud) => {
                                    const AudienceIcon = aud.icon;
                                    return (
                                        <button
                                            key={`aud-opt-${aud.value}`}
                                            type="button"
                                            onClick={() => { setAudience(aud.label); setShowAudienceDropdown(false); }}
                                            className="w-full px-4 py-2.5 text-left bg-transparent border-none cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 outline-none flex items-center gap-2 font-bold text-text-primary dark:text-white"
                                        >
                                            <AudienceIcon className="w-3.5 h-3.5 opacity-60" />
                                            <span>{aud.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {!showPollComposer && (
                        <button
                            type="button"
                            onClick={() => {
                                const nextType = contentType === 'post' ? 'voice' : 'post';
                                setContentType(nextType);
                                if (nextType !== 'voice') setSelectedCampaignId('');
                            }}
                            className="flex items-center gap-2 px-3 py-2 bg-black/[0.02] dark:bg-[#222] border border-black/10 dark:border-white/10 rounded-full text-text-primary dark:text-white text-xs font-bold cursor-pointer transition-colors outline-none"
                        >
                            <span className="capitalize">Type: {contentType}</span>
                        </button>
                    )}
                </div>

                {/* 📝 Content Editor Textarea Canvas Block */}
                <div className="space-y-4 pt-1 flex flex-col relative">
                    {contentType === 'voice' && (
                        <div className="flex flex-col gap-3">
                            <input
                                type="text"
                                placeholder="Title (optional)"
                                value={title}
                                onChange={(e) => e.target.value.length <= 150 && setTitle(e.target.value)}
                                className="w-full bg-white dark:bg-[#111111] border border-black/10 dark:border-white/5 rounded-xl px-4 py-3 text-sm font-bold text-text-primary dark:text-white focus:outline-none focus:border-primary-container transition-colors"
                            />

                            {/* Optional Organize campaign link — hidden entirely when the
                                active identity has no current/future campaigns. */}
                            {myActiveCampaigns.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="voice-campaign-link"
                                        className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-foreground"
                                    >
                                        <span className="material-symbols-outlined text-[16px] text-primary">campaign</span>
                                        <span>Link to an Organize Campaign</span>
                                        <span className="font-normal text-muted-foreground">(Optional)</span>
                                    </label>
                                    <select
                                        id="voice-campaign-link"
                                        value={effectiveSelectedCampaignId}
                                        onChange={(e) => setSelectedCampaignId(e.target.value)}
                                        className="w-full bg-background border border-input rounded-xl px-4 py-3 text-sm font-medium text-foreground focus:outline-none focus:border-primary transition-colors cursor-pointer"
                                    >
                                        <option value="">None — Editorial / Commentary Only</option>
                                        {myActiveCampaigns.map((campaign) => (
                                            <option key={campaign.id} value={campaign.id}>
                                                {campaign.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="relative w-full emoji-dropdown-container">
                        {/* 🚨 Content Warning Input Row Field Dropdown */}
                        {showCwInput && (
                            <div className="animate-in slide-in-from-top-2 duration-150 w-full">
                                <input
                                    type="text"
                                    placeholder="Content Warning description (e.g. Spoilers, sensitive data)..."
                                    value={cwText}
                                    onChange={(e) => setCwText(e.target.value)}
                                    className="w-full bg-white dark:bg-[#111111] border border-black/10 dark:border-white/5 rounded-xl px-4 py-3 text-sm font-bold text-text-primary dark:text-white focus:outline-none focus:border-primary-container transition-colors"
                                />
                            </div>
                        )}
                        <textarea
                            placeholder={showPollComposer ? 'What would you like to ask the kollective?' : "What's breaking across your local grid node?"}
                            rows={showPollComposer ? 3 : 5}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            className="post-composer-input w-full bg-white dark:bg-[#111111] border border-black/10 dark:border-white/5 rounded-xl p-4 text-base font-medium text-text-primary dark:text-white focus:outline-none focus:border-primary-container resize-none leading-relaxed transition-colors placeholder:text-text-secondary/30"
                        />
                        {showEmojiDropdown && (
                            <EmojiSelector
                                onSelect={(emoji) => setContent(prev => prev + emoji)}
                                onClose={() => setShowEmojiDropdown(false)}
                                className="bottom-16 left-2 z-50"
                            />
                        )}
                    </div>

                    {/* ⏳ Real-Time OpenGraph Link Preview Loading Skeleton */}
                    {isLoadingPreview && !previewCard && (
                        <div className="loading-skeleton animate-pulse flex items-center gap-3 p-3 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/5 select-none">
                            <div className="w-14 h-14 rounded-lg bg-black/10 dark:bg-white/10 shrink-0" />
                            <div className="flex-1 space-y-2 py-1">
                                <div className="h-3.5 bg-black/10 dark:bg-white/10 rounded w-3/4" />
                                <div className="h-2.5 bg-black/10 dark:bg-white/10 rounded w-1/2" />
                                <span className="text-[11px] font-mono text-text-secondary/70">Retrieving link preview...</span>
                            </div>
                        </div>
                    )}

                    {/* 🔗 Real-Time OpenGraph Link Preview Card */}
                    {previewCard && !isLoadingPreview && (
                        <div className="relative group mt-1">
                            <a
                                href={previewCard.url || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="link-preview-card block overflow-hidden rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-[#161b22]/70 hover:dark:bg-[#161b22] hover:border-black/20 dark:hover:border-white/20 transition-all text-inherit no-underline select-text"
                            >
                                <div className="flex flex-col sm:flex-row items-stretch">
                                    {previewCard.image_url ? (
                                        <div className="sm:w-36 h-28 sm:h-auto bg-black/10 dark:bg-white/5 shrink-0 overflow-hidden relative">
                                            <img
                                                src={previewCard.image_url}
                                                alt={previewCard.title || 'Preview thumbnail'}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                            />
                                        </div>
                                    ) : (
                                        <div className="sm:w-28 h-20 sm:h-auto bg-black/5 dark:bg-white/5 shrink-0 flex items-center justify-center">
                                            <Globe className="w-6 h-6 text-text-secondary opacity-40" />
                                        </div>
                                    )}
                                    <div className="p-3 sm:p-4 flex-1 flex flex-col justify-center min-w-0">
                                        <span className="text-[10px] font-mono text-text-secondary uppercase tracking-wider mb-1 flex items-center gap-1">
                                            <Globe className="w-3 h-3" />
                                            {previewCard.domain || 'External Link'}
                                        </span>
                                        <h4 className="preview-title text-sm sm:text-base font-bold text-text-primary dark:text-white line-clamp-1 leading-snug group-hover:text-primary transition-colors">
                                            {previewCard.title || previewCard.domain}
                                        </h4>
                                        {previewCard.description && (
                                            <p className="preview-desc text-xs text-text-secondary line-clamp-2 leading-relaxed mt-1">
                                                {previewCard.description}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </a>
                            {/* Dismiss Close Icon Wrapper Button */}
                            <button
                                type="button"
                                onClick={handleDismissPreview}
                                title="Remove preview"
                                aria-label="Remove preview"
                                className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition-all z-20 cursor-pointer shadow-md text-xs font-bold leading-none border border-white/20"
                            >
                                ✕
                            </button>
                        </div>
                    )}

                    {uploadedAttachments.length > 0 && <div className="pt-1">{renderImageGrid()}</div>}

                    {/* 📊 DYNAMIC INLINE POLL INJECTION PLATFORM */}
                    {showPollComposer && (
                        <div className="animate-in slide-in-from-top-3 duration-200">
                            <PollComposer
                                options={pollOptions}
                                setOptions={setPollOptions}
                                expiresValue={pollExpires}
                                setExpiresValue={setPollExpires}
                                onClose={handleClearPoll}
                            />
                        </div>
                    )}
                </div>

                {/* Toolbar Footer Toolbar Row Panel */}
                <div className="flex items-center justify-between pt-4 border-t border-black/5 dark:border-white/5 mt-2 select-none font-mono text-[10px] uppercase font-bold tracking-wider">
                    <div className="flex items-center gap-1">
                        {!uploadedAttachments.some(isVideoAttachment) && (
                            <button
                                type="button"
                                onClick={() => { setPostTab('image'); setTimeout(() => document.getElementById('modal-img-upload')?.click(), 50); }}
                                className="p-2.5 bg-transparent text-text-secondary hover:text-text-primary border-none cursor-pointer outline-none transition-colors"
                                title="Attach Media"
                                aria-label="Attach Media"
                            >
                                <ImageIcon className="w-4 h-4" />
                            </button>
                        )}
                        <input
                            type="file"
                            id="modal-img-upload"
                            accept="image/*,video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                            multiple
                            className="hidden"
                            onChange={handleFileChange}
                        />
                        {isUploading && (
                            <span className="flex items-center gap-1.5 text-xs text-primary-container font-mono font-bold px-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Uploading...
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowEmojiDropdown(!showEmojiDropdown)}
                            className="p-2.5 bg-transparent text-text-secondary hover:text-text-primary border-none cursor-pointer emoji-trigger-btn outline-none transition-colors"
                            title="Insert Emojis"
                        >
                            <Smile className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowPollComposer(!showPollComposer)}
                            className={cn(
                                "p-2.5 rounded-xl flex items-center justify-center border-none transition-all cursor-pointer outline-none",
                                showPollComposer ? 'bg-primary-container/20 text-primary-container' : 'text-text-secondary hover:bg-black/5 dark:hover:bg-white/5 bg-transparent'
                            )}
                            title="Create Poll"
                        >
                            <BarChart3 className="w-4 h-4" />
                        </button>
                        {/* 🛡️ Content Warning (CW) Action Toggle Button */}
                        <button
                            type="button"
                            onClick={() => setShowCwInput(!showCwInput)}
                            className={cn(
                                "p-2.5 rounded-xl flex items-center justify-center border-none transition-all cursor-pointer outline-none font-sans font-black text-[10px] tracking-wider",
                                showCwInput
                                    ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                                    : 'text-text-secondary hover:bg-black/5 dark:hover:bg-white/5 bg-transparent'
                            )}
                            title="Toggle Content Warning"
                        >
                            CW
                        </button>
                    </div>

                    <div className="flex items-center gap-4">
                        <span className={cn("text-xs font-mono font-bold select-none", charsLeft < 0 ? 'text-rose-500' : 'text-text-secondary/30')}>{charsLeft}</span>
                        <button
                            type="submit"
                            disabled={isSubmitDisabled || mutation.isPending || isUploading}
                            className="publish-btn px-5 py-2.5 bg-primary-container text-white font-black text-xs rounded-xl hover:brightness-105 active:scale-95 transition-all border-none uppercase tracking-wider disabled:opacity-40 outline-none select-none crimson-glow cursor-pointer"
                        >
                            {mutation.isPending ?
                                <div className="flex items-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Broadcasting...
                                </div>
                                :
                                'Broadcast'
                            }
                        </button>
                    </div>
                </div>
            </form>

            {/* 🖼️ ALT TEXT MODAL */}
            {editingAltIndex !== null && (
                <Dialog open={editingAltIndex !== null} onOpenChange={(open) => !open && setEditingAltIndex(null)}>
                    <DialogContent className="max-w-[420px] bg-white dark:bg-[#141414] text-text-primary dark:text-white border border-black/10 dark:border-white/10 rounded-2xl p-6 shadow-2xl text-left font-sans animate-in fade-in duration-150">
                        <DialogHeader className="border-b border-black/5 dark:border-white/10 pb-4 p-0 bg-transparent flex flex-row items-center justify-between select-none">
                            <DialogTitle className="text-lg font-black text-text-primary dark:text-white flex items-center gap-2 tracking-tight uppercase text-sm">
                                Describe Image (Alt Text)
                            </DialogTitle>
                            <DialogClose onClick={() => setEditingAltIndex(null)} />
                        </DialogHeader>
                        <div className="py-4 space-y-3">
                            <p className="text-xs text-text-secondary">
                                Provide alternative text describing the image for accessibility.
                            </p>
                            <input
                                type="text"
                                placeholder="Describe image (alt text)..."
                                value={altDraft}
                                onChange={(e) => setAltDraft(e.target.value)}
                                className="w-full bg-black/5 dark:bg-[#1e1e1e] border border-black/10 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-text-primary dark:text-white outline-none focus:border-primary-container"
                                autoFocus
                            />
                        </div>
                        <DialogFooter className="flex justify-end gap-2 pt-3 border-t-0 p-0 font-mono font-bold text-xs tracking-wider select-none">
                            <button
                                type="button"
                                onClick={async () => {
                                    const targetAttachment = uploadedAttachments[editingAltIndex];
                                    const newAlt = altDraft.trim();
                                    setUploadedAttachments((prev) =>
                                        prev.map((a, i) => i === editingAltIndex ? { ...a, alt: newAlt } : a)
                                    );
                                    setEditingAltIndex(null);

                                    if (targetAttachment?.id) {
                                        try {
                                            await apiFetch(`/media/${targetAttachment.id}`, {
                                                method: 'PUT',
                                                body: JSON.stringify({ description: newAlt })
                                            });
                                        } catch (e) {
                                            console.error("Failed to update attachment description:", e);
                                        }
                                    }
                                }}
                                className="px-5 py-2.5 bg-primary-container text-white font-black rounded-xl hover:brightness-105 active:scale-95 transition-all border-none uppercase tracking-wider outline-none cursor-pointer"
                            >
                                Save
                            </button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}

            {/* 🚀 UPGRADED DYNAMIC TOAST FEEDBACK INTERCEPTOR */}
            {feedbackModal && (
                <Dialog open={!!feedbackModal} onOpenChange={() => {
                    const isSuccess = feedbackModal.type === 'success';
                    setFeedbackModal(null);
                    if (isSuccess) {
                        if (typeof setCreatePostOpen === 'function') setCreatePostOpen(false);
                        if (typeof onOpenChange === 'function') onOpenChange(false);
                    }
                }}>
                    <DialogContent className="max-w-[420px] bg-white dark:bg-[#141414] text-text-primary dark:text-white border border-black/10 dark:border-white/10 rounded-2xl p-6 shadow-2xl text-left font-sans animate-in fade-in duration-150">
                        <DialogHeader className="border-b border-black/5 dark:border-white/10 pb-4 p-0 bg-transparent flex flex-row items-center justify-between select-none">
                            <DialogTitle className="text-lg font-black text-text-primary dark:text-white flex items-center gap-2 tracking-tight uppercase text-sm">
                                {feedbackModal.type === 'error'
                                    ? <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0" />
                                    : <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                                }
                                <span>{feedbackModal.title}</span>
                            </DialogTitle>
                            <DialogClose onClick={() => {
                                const isSuccess = feedbackModal.type === 'success';
                                setFeedbackModal(null);
                                if (isSuccess) {
                                    if (typeof setCreatePostOpen === 'function') setCreatePostOpen(false);
                                    if (typeof onOpenChange === 'function') onOpenChange(false);
                                }
                            }} />
                        </DialogHeader>
                        <div className="py-4 space-y-1">
                            <p className="text-text-secondary font-medium text-sm leading-relaxed">
                                {feedbackModal.message}
                            </p>
                        </div>
                        <DialogFooter className="flex justify-end pt-3 border-t-0 p-0 uppercase font-mono font-bold text-xs tracking-wider select-none">
                            <button
                                type="button"
                                onClick={() => {
                                    const isSuccess = feedbackModal.type === 'success';
                                    setFeedbackModal(null);
                                    if (isSuccess) {
                                        if (typeof setCreatePostOpen === 'function') setCreatePostOpen(false);
                                        if (typeof onOpenChange === 'function') onOpenChange(false);
                                    }
                                }}
                                className={cn(
                                    "w-full py-3 font-black rounded-xl shadow-lg transition-all cursor-pointer border-none outline-none text-white",
                                    feedbackModal.type === 'error' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                                )}
                            >
                                Dismiss
                            </button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}
