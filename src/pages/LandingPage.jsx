// src/pages/LandingPage.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AtSign,
    Globe,
    Code,
    ChevronUp,
    ChevronDown,
    Sun,
    Moon,
    BadgeCheck,
    Megaphone,
    Globe2,
    BarChart3,
    ArrowRight,
    Check,
    X
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { cn } from '../lib/utils';

// Phase 2: flip to true when Local Businesses and Grassroots Organizing go public.
const SHOW_ECOSYSTEM_CONTRAST = false;

export const LandingPage = () => {
    const theme = useStore((s) => s.theme);
    const toggleTheme = useStore((s) => s.toggleTheme);
    const isLight = theme === 'light';
    const [activeFaq, setActiveFaq] = useState(null);

    const faqs = [
        {
            q: 'What is Kollective?',
            a: 'Kollective is a community-driven social network built for working people, independent journalists, and economists. It is a platform dedicated to highlighting everyday grassroots realities alongside expert analysis, free from corporate censorship.'
        },
        {
            q: 'How do I get started?',
            a: 'Click "Join the Kollective" to set up your account. From there, you can browse the feed, share your perspective on local issues, or read deep-dive analyses from verified professionals immediately.'
        },
        {
            q: 'What types of content can I share?',
            a: 'You can publish standard Posts to share your everyday experiences, images, or links. You can broadcast urgent Voice Posts instantly to highlight pressing issues or live happenings around you or in the world.'
        },
        {
            q: 'Is Kollective free to use?',
            a: 'Yes, Kollective is completely free to use. We operate on principles of community support and independent media, ensuring that the platform remains accessible to every working-class voice.'
        },
        {
            q: 'How do I control who sees my content?',
            a: 'When posting, you can choose your visibility. You can share Globally to reach the entire platform, or limit your post to your specific Local Community feed to connect directly with nearby neighbors and organizers.'
        }
    ];

    const pillars = [
        {
            id: 'profile-setup',
            icon: BadgeCheck,
            title: 'Choose Your Lens',
            body: 'Register as an individual or an organization. Highlight your background as a citizen, journalist, or economist.'
        },
        {
            id: 'urgent-voice-posts',
            icon: Megaphone,
            title: 'Broadcast a Voice',
            body: 'Flag pressing local issues and live happenings immediately. Get urgent realities noticed by your community.'
        },
        {
            id: 'targeted-sharing',
            icon: Globe2,
            title: 'Local-to-Global Feeds',
            body: 'Post daily experiences, images, or media links. Target your audience locally or broadcast globally.'
        },
        {
            id: 'discover-analysis',
            icon: BarChart3,
            title: 'Verified Analysis',
            body: 'Follow working-class stories, look through nearby regional feeds, and read verified data from economists.'
        }
    ];

    const oldPlatformWay = [
        'Algorithmic throttling',
        'Rented audiences',
        'Engagement bait',
        'Noise over substance',
        'Disconnected communities'
    ];

    const kollectiveWay = [
        'Direct constituency & city connections',
        'Verified Scholars & Independent Journalists',
        'Co-operative local businesses',
        'Grassroots organizing',
        'Zero corporate ad-mining'
    ];

    return (
        <div className="bg-background text-on-surface font-body-md antialiased min-h-screen selection:bg-primary-container selection:text-white flex flex-col text-left">
            {/* Top Navigation Bar */}
            <nav className="w-full sticky top-0 z-50 backdrop-blur-xl dark:bg-[#090d12]/80 bg-white/80 border-b dark:border-white/10 border-black/5 shadow-sm px-4 sm:px-10 md:px-20 select-none">
                <div className="max-w-[1280px] mx-auto flex justify-between items-center h-20">
                    <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
                        <img src="/Shield&WINGS.png" alt="Kollective Logo" className="h-14 w-14 object-contain" />
                        <span className="text-xl font-bold inline-block bg-[#CC033B] bg-clip-text text-transparent"
                            style={{ fontSize: "36px", fontFamily: "Protest Riot, sans-serif" }}>
                            Kollective
                        </span>
                    </Link>

                    <div className="flex items-center gap-2 font-sans">
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                            className="p-2.5 rounded-full text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer border-none bg-transparent"
                        >
                            {isLight ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                        </button>
                        <Link
                            to="/login"
                            className="px-4 py-2.5 rounded-lg text-text-primary hover:bg-black/5 dark:hover:bg-white/10 font-bold text-xs uppercase tracking-wider transition-colors"
                        >
                            Voice In
                        </Link>
                        <Link
                            to="/create-account"
                            className="px-6 py-2.5 rounded-lg bg-[#CC033B] hover:bg-[#a3022f] text-white border-2 border-[#8f0229] font-bold text-xs uppercase tracking-wider transition-colors shadow-sm"
                        >
                            Join
                        </Link>
                    </div>
                </div>
            </nav>

            <main className="flex-1 w-full relative">
                {/* Hero Section */}
                <section className="relative overflow-hidden pt-20 pb-32 md:pt-32 md:pb-48 w-full border-b dark:border-white/5 border-black/5">
                    <div className={cn(
                        "absolute inset-0 z-0 pointer-events-none select-none",
                        isLight ? 'opacity-45' : 'opacity-30'
                    )}>
                        <img
                            alt="Collective Power Graphic"
                            className="w-full h-full object-cover"
                            src={!isLight ? '/people-light-bg.png' : '/people-dark-bg.png'}
                        />
                        <div className={cn(
                            "absolute inset-0",
                            isLight
                                ? 'bg-gradient-to-b from-background/10 via-background/40 to-background'
                                : 'bg-gradient-to-b from-black/20 via-black/45 to-background'
                        )}></div>
                    </div>

                    <div className="max-w-[1280px] mx-auto px-6 md:px-12 relative z-10 text-center">
                        <div className={cn(
                            "inline-flex items-center gap-2 px-5 py-2 rounded-full mb-8 border shadow-sm select-none",
                            isLight
                                ? "bg-primary text-on-primary border-primary"
                                : "bg-surface-crimson-low border-primary-container/30 text-amber-400"
                        )}>
                            <span className={cn(
                                "w-2 h-2 rounded-full animate-pulse",
                                isLight ? "bg-on-primary" : "bg-amber-400"
                            )}></span>
                            <span className="font-label-sm uppercase tracking-widest text-sm font-bold">
                                The Voice of the People
                            </span>
                            <span className={cn(
                                "w-2 h-2 rounded-full animate-pulse",
                                isLight ? "bg-on-primary" : "bg-amber-400"
                            )}></span>
                        </div>

                        <h1 className="font-display-lg text-6xl md:text-8xl text-foreground mb-6 leading-none max-w-5xl mx-auto tracking-tighter font-black select-none"
                            style={{ fontFamily: "Protest Riot, sans-serif" }}>
                            Kollective
                            <span className="block mt-5 font-sans font-black tracking-tight uppercase text-2xl md:text-5xl text-[#CC033B] dark:text-primary-container">
                                Of the people, for the people
                            </span>
                        </h1>

                        <p className="font-body-lg text-on-surface font-medium mb-12 max-w-3xl mx-auto leading-relaxed text-xl bg-white/50 dark:bg-black/30 backdrop-blur-md border border-white/30 dark:border-white/10 p-6 sm:p-8 rounded-2xl font-sans shadow-none">
                            If 'X', 'Threads' and 'Truth' feel like someone's private property and decentralized apps leave us disconnected, <strong className="font-black text-foreground">Kollective</strong> is where we stand united to reclaim our <span className="font-black tracking-wide underline underline-offset-4 decoration-2 text-[#CC033B] decoration-[#CC033B] dark:text-amber-400 dark:decoration-amber-400">"Voice"</span>—because we are <span className="text-[#CC033B] dark:text-primary-container font-extrabold">stronger together</span>.
                        </p>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 select-none font-sans">
                            <Link
                                to="/create-account"
                                className="inline-flex items-center justify-center gap-2 px-10 py-4 text-base font-extrabold uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-black border-2 border-amber-500/80 rounded-lg transition-all active:scale-95 shadow-lg shadow-amber-500/15"
                            >
                                Join the Kollective
                                <ArrowRight className="w-5 h-5" />
                            </Link>
                            <Link
                                to="/login"
                                className="inline-flex items-center justify-center gap-2 px-10 py-4 text-base font-bold uppercase tracking-wider rounded-lg border-2 border-foreground/25 hover:border-primary-container/70 bg-background/60 backdrop-blur-sm text-text-primary transition-all active:scale-95"
                            >
                                Voice In
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Corporate Platforms vs. The Kollective Way */}
                {SHOW_ECOSYSTEM_CONTRAST && (
                <section className="py-24 bg-background border-b dark:border-white/5 border-black/5 w-full">
                    <div className="max-w-[1280px] mx-auto px-6 md:px-12">
                        <div className="text-center mb-14 select-none">
                            <p className="text-xs font-black uppercase tracking-[0.3em] text-[#CC033B] mb-3">
                                The Difference
                            </p>
                            <h2 className="text-4xl md:text-6xl font-black tracking-tight uppercase text-foreground">
                                Corporate Platforms vs. The Kollective Way
                            </h2>
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2 font-sans">
                            <div className="bg-card border border-border rounded-2xl p-8 md:p-10 shadow-none">
                                <h3 className="text-xl md:text-2xl font-black uppercase tracking-tight text-text-secondary mb-6">
                                    The Old Platform Way
                                </h3>
                                <ul className="space-y-4">
                                    {oldPlatformWay.map((item) => (
                                        <li key={item} className="flex items-start gap-3 text-text-secondary font-semibold">
                                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-500">
                                                <X className="w-3.5 h-3.5" />
                                            </span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="bg-card border border-[#CC033B]/30 rounded-2xl p-8 md:p-10 shadow-none relative overflow-hidden">
                                <div className="absolute -top-20 -right-20 w-56 h-56 bg-[#CC033B]/10 blur-3xl rounded-full pointer-events-none" />
                                <h3 className="text-xl md:text-2xl font-black uppercase tracking-tight text-[#CC033B] mb-6 relative z-10">
                                    The Kollective Way
                                </h3>
                                <ul className="space-y-4 relative z-10">
                                    {kollectiveWay.map((item) => (
                                        <li key={item} className="flex items-start gap-3 text-text-primary font-bold">
                                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#CC033B]/10 text-[#CC033B]">
                                                <Check className="w-3.5 h-3.5" />
                                            </span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </section>
                )}

                {/* Pillars / Features Bento Grid */}
                <section className="py-24 bg-background border-b dark:border-white/5 border-black/5 w-full">
                    <div className="max-w-[1280px] mx-auto px-6 md:px-12">
                        <div className="text-center mb-16 select-none">
                            <h2 className="font-display-lg text-4xl md:text-6xl text-foreground font-black tracking-tight uppercase">
                                The Foundation of Collective Power
                            </h2>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2 font-sans">
                            {pillars.map(({ id, icon: Icon, title, body }) => (
                                <div
                                    key={id}
                                    id={id}
                                    className="p-8 bg-card border border-border rounded-2xl shadow-none hover:border-[#CC033B]/40 transition-all text-left"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-[#CC033B]/10 border border-[#CC033B]/20 flex items-center justify-center mb-6 text-[#CC033B] dark:bg-primary-container/10 dark:border-primary-container/20 dark:text-primary-container">
                                        <Icon className="w-6 h-6" />
                                    </div>
                                    <h3 className="text-text-primary mb-3 font-black text-xl tracking-tight">
                                        {title}
                                    </h3>
                                    <p className="text-text-secondary text-base font-semibold leading-relaxed">
                                        {body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* CTA Banner */}
                <section className="py-24 bg-background w-full font-sans">
                    <div className="max-w-[1280px] mx-auto px-6 md:px-12">
                        <div className="bg-card rounded-[32px] p-12 md:p-20 text-center border border-border relative overflow-hidden shadow-none">
                            <div className="absolute -top-24 -right-24 w-64 h-64 bg-[#CC033B]/10 blur-[100px] rounded-full pointer-events-none"></div>
                            <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-[#CC033B]/5 blur-[100px] rounded-full pointer-events-none"></div>

                            <h2 className="text-foreground mb-6 relative z-10 text-4xl md:text-6xl font-black tracking-tighter uppercase select-none">
                                Ready to take back your voice?
                            </h2>
                            <p className="text-text-secondary font-medium mb-12 max-w-2xl mx-auto relative z-10 text-lg sm:text-xl leading-relaxed">
                                Be part of the foundation. Join the new wave of social interaction built for everyday people and real community voices.
                            </p>
                            <div className="relative z-10 select-none">
                                <Link
                                    to="/create-account"
                                    className="inline-flex items-center justify-center gap-2 px-12 py-5 bg-[#CC033B] hover:bg-[#a3022f] text-white border-2 border-[#8f0229] rounded-lg font-bold transition-all active:scale-95 shadow-lg shadow-[#CC033B]/20 uppercase text-sm tracking-wider"
                                >
                                    Join the Kollective Today
                                    <ArrowRight className="w-5 h-5" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* FAQ Section Accordion List */}
                <section className="py-24 bg-background w-full">
                    <div className="max-w-[1280px] mx-auto px-6 md:px-12">
                        <div className="text-center mb-16 select-none font-sans">
                            <h2 className="text-[#CC033B] dark:text-primary-container mb-3 font-black text-4xl uppercase tracking-tight">
                                Frequently Asked Questions
                            </h2>
                            <p className="text-text-secondary text-lg font-medium">
                                Everything you need to know about the platform structure
                            </p>
                        </div>

                        <div className="max-w-4xl mx-auto space-y-4 font-sans text-left">
                            {faqs.map((faq, index) => {
                                const isOpen = activeFaq === index;
                                return (
                                    <div
                                        key={`faq-row-${index}`}
                                        onClick={() => setActiveFaq(isOpen ? null : index)}
                                        className="bg-card border border-border rounded-2xl p-6 hover:border-[#CC033B]/30 transition-all cursor-pointer group shadow-none"
                                    >
                                        <div className="flex justify-between items-center select-none gap-4">
                                            <h3 className="text-text-primary font-extrabold text-lg tracking-tight">{faq.q}</h3>
                                            {isOpen
                                                ? <ChevronUp className="w-5 h-5 shrink-0 text-[#CC033B] dark:text-primary-container transition-colors" />
                                                : <ChevronDown className="w-5 h-5 shrink-0 text-text-secondary group-hover:text-[#CC033B] dark:group-hover:text-primary-container transition-colors" />}
                                        </div>
                                        {isOpen && (
                                            <p className="mt-4 text-text-secondary text-base sm:text-lg leading-relaxed border-t border-border pt-4 animate-in fade-in duration-200">
                                                {faq.a}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer System Container */}
            <footer className="w-full py-16 bg-card border-t border-border font-sans select-none">
                <div className="max-w-[1280px] mx-auto px-6 md:px-12">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-16 text-left">
                        <div className="col-span-2 space-y-4">
                            <div className="text-2xl font-black tracking-tighter text-[#CC033B] uppercase">
                                Kollective
                            </div>
                            <p className="text-sm font-semibold text-text-secondary leading-relaxed pr-6 max-w-sm">
                                Building the foundation for a truly sovereign and decentralized digital society.
                            </p>
                        </div>

                        <div className="space-y-4">
                            <h4 className="text-xs font-black tracking-widest uppercase text-text-primary">Platform</h4>
                            <ul className="space-y-3 text-sm font-bold">
                                <li><Link to="/create-account" className="text-text-secondary hover:text-[#CC033B] transition-colors">Join the Kollective</Link></li>
                                <li><Link to="/login" className="text-text-secondary hover:text-[#CC033B] transition-colors">Member Sign In</Link></li>
                                <li><Link to="/terms" className="text-text-secondary hover:text-[#CC033B] transition-colors">Community Guidelines</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-4">
                            <h4 className="text-xs font-black tracking-widest uppercase text-text-primary">Resources</h4>
                            <ul className="space-y-3 text-sm font-bold">
                                <li><Link to="/privacy" className="text-text-secondary hover:text-[#CC033B] transition-colors">Privacy Policy</Link></li>
                                <li><Link to="/terms" className="text-text-secondary hover:text-[#CC033B] transition-colors">Terms of Service</Link></li>
                                <li><Link to="/contact" className="text-text-secondary hover:text-[#CC033B] transition-colors">Contact</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-4">
                            <h4 className="text-xs font-black tracking-widest uppercase text-text-primary">Legal Matrix</h4>
                            <ul className="space-y-3 text-sm font-bold">
                                <li><Link to="/privacy" className="text-text-secondary hover:text-[#CC033B] transition-colors">Privacy Policy</Link></li>
                                <li><Link to="/terms" className="text-text-secondary hover:text-[#CC033B] transition-colors">Terms of Service</Link></li>
                                <li><Link to="/contact" className="text-text-secondary hover:text-[#CC033B] transition-colors">Contact Node</Link></li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-8 border-t border-border flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-medium text-text-secondary">
                        <div>
                            © {new Date().getFullYear()} Kollective. Built for the Sovereign Voice. All rights reserved.
                        </div>
                        <div className="flex items-center gap-5">
                            <Link to="/login" className="text-text-secondary hover:text-[#CC033B] transition-colors p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg" aria-label="Member sign in">
                                <Globe className="w-4 h-4" />
                            </Link>
                            <Link to="/contact" className="text-text-secondary hover:text-[#CC033B] transition-colors p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg" aria-label="Contact Kollective">
                                <AtSign className="w-4 h-4" />
                            </Link>
                            <Link to="/create-account" className="text-text-secondary hover:text-[#CC033B] transition-colors p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg" aria-label="Create an account">
                                <Code className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};
