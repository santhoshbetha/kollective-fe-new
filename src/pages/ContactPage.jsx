// src/pages/ContactPage.jsx
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';

export const ContactPage = () => {
    return (
        <div className="min-h-screen bg-background text-on-surface font-sans flex flex-col">
            <header className="w-full border-b border-border bg-card/80 backdrop-blur-xl">
                <div className="max-w-4xl mx-auto flex items-center justify-between px-6 py-5">
                    <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
                        <img src="/Shield&WINGS.png" alt="Kollective Logo" className="h-12 w-auto" />
                        <span className="text-2xl font-black tracking-tight bg-[#CC033B] bg-clip-text text-transparent"
                            style={{ fontFamily: 'Protest Riot, sans-serif' }}>
                            Kollective
                        </span>
                    </Link>
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Home
                    </Link>
                </div>
            </header>

            <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-20">
                <div className="bg-card border border-border rounded-2xl p-10 md:p-14 shadow-none">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#CC033B]/10 border border-[#CC033B]/20 text-[#CC033B] text-xs font-black uppercase tracking-widest mb-8">
                        <ShieldCheck className="w-4 h-4" />
                        Contact the Kollective
                    </div>

                    <h1 className="text-4xl md:text-5xl font-black tracking-tight text-foreground mb-4">
                        Talk to the people behind the platform.
                    </h1>
                    <p className="text-text-secondary text-lg leading-relaxed max-w-2xl mb-10">
                        For account support, verification questions, moderation appeals, or press inquiries,
                        reach the Kollective team directly. We are a community-run platform, and real people
                        read every message.
                    </p>

                    <a
                        href="mailto:team@kollective.social"
                        className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-[#CC033B] hover:bg-[#a3022f] text-white font-bold transition-colors"
                    >
                        <Mail className="w-5 h-5" />
                        team@kollective.social
                    </a>

                    <div className="mt-12 pt-8 border-t border-border grid gap-6 sm:grid-cols-2 text-sm">
                        <div>
                            <h2 className="font-black text-text-primary mb-2 uppercase tracking-wider text-xs">Support</h2>
                            <p className="text-text-secondary leading-relaxed">
                                Account access, verification, and technical help.
                            </p>
                        </div>
                        <div>
                            <h2 className="font-black text-text-primary mb-2 uppercase tracking-wider text-xs">Moderation</h2>
                            <p className="text-text-secondary leading-relaxed">
                                Appeals, safety reports, and community guideline questions.
                            </p>
                        </div>
                    </div>
                </div>
            </main>

            <footer className="w-full border-t border-border bg-card">
                <div className="max-w-4xl mx-auto px-6 py-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs font-semibold text-text-secondary">
                    <span>© {new Date().getFullYear()} Kollective. Built for the Sovereign Voice.</span>
                    <div className="flex items-center gap-5">
                        <Link to="/terms" className="hover:text-[#CC033B] transition-colors">Terms</Link>
                        <Link to="/privacy" className="hover:text-[#CC033B] transition-colors">Privacy</Link>
                        <Link to="/login" className="hover:text-[#CC033B] transition-colors">Log In</Link>
                    </div>
                </div>
            </footer>
        </div>
    );
};
