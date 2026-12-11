// src/features/businesses/components/BusinessContactModal.jsx
import { useState } from 'react';
import { Phone, Mail, Globe, MapPin, Clock, Copy, X, Check } from 'lucide-react';

const valueOr = (value, fallback = 'Not provided') =>
    (typeof value === 'string' && value.trim()) || fallback;

export function BusinessContactModal({ business, open, onClose }) {
    const [copied, setCopied] = useState('');

    if (!open || !business) return null;

    const phone = business.phone || business.contact?.phone;
    const email = business.email || business.contact?.email;
    const website = business.website || business.contact?.website;
    const address = business.address ||
        [business.street, business.city, business.state, business.zip].filter(Boolean).join(', ');
    const hours = business.hours || business.business_hours || business.metadata?.business_hours;

    const copy = async (label, value) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(label);
            setTimeout(() => setCopied(''), 1800);
        } catch {
            /* ignore clipboard failures */
        }
    };

    const rows = [
        { key: 'phone', label: 'Phone', Icon: Phone, value: phone, href: phone ? `tel:${phone}` : null, action: 'Call' },
        { key: 'email', label: 'Email', Icon: Mail, value: email, href: email ? `mailto:${email}` : null, action: 'Email' },
        { key: 'website', label: 'Website', Icon: Globe, value: website, href: website ? (website.startsWith('http') ? website : `https://${website}`) : null, action: 'Visit' },
        { key: 'address', label: 'Address', Icon: MapPin, value: address },
        { key: 'hours', label: 'Operating Hours', Icon: Clock, value: hours }
    ];

    return (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
            <div data-testid="contact-modal" className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-border bg-card p-5 sm:p-7 shadow-2xl space-y-4 max-h-[85dvh] overflow-y-auto pb-24 sm:pb-7">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-primary-container">Contact Business</p>
                        <h3 className="text-base sm:text-lg font-black text-text-primary break-words">{business.name}</h3>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close contact information" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-secondary hover:bg-muted cursor-pointer">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-2.5">
                    {rows.map(({ key, label, Icon, value, href, action }) => (
                        <div key={key} className="rounded-xl border border-border bg-surface-container-low p-3">
                            <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-widest text-text-secondary">
                                <Icon className="h-3.5 w-3.5" /> {label}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="min-w-0 flex-1 break-all text-sm font-semibold text-text-primary">
                                    {valueOr(value)}
                                </span>
                                {value && (
                                    <button
                                        type="button"
                                        onClick={() => copy(key, value)}
                                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-border px-2 text-[11px] font-mono font-bold text-text-secondary hover:text-text-primary"
                                    >
                                        {copied === key ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                                        {copied === key ? 'Copied' : 'Copy'}
                                    </button>
                                )}
                                {href && action && (
                                    <a href={href} className="inline-flex min-h-[32px] items-center rounded-lg bg-primary-container px-2.5 text-[11px] font-bold text-white no-underline">
                                        {action}
                                    </a>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
