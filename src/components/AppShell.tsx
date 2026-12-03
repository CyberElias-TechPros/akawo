'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/lib/auth/AuthProvider';
import { Logo } from '@/components/Logo';

const NAV = [
    { to: '/dashboard', label: 'Dashboard', end: true },
    { to: '/contributions', label: 'Contributions' },
    { to: '/contributions/history', label: 'History' },
    { to: '/verification', label: 'Verification' },
    { to: '/notifications', label: 'Notifications' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
    const { user, logout } = useAuth();
    const router = useRouter();
    const reduced = useReducedMotion() ?? false;
    const [open, setOpen] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const pathname = usePathname();

    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    const onLogout = async () => {
        setSigningOut(true);
        await logout();
        router.push('/login');
    };

    const isActive = (to: string, end?: boolean) => {
        if (end) return pathname === to;
        return pathname === to || pathname.startsWith(to + '/');
    };

    return (
        <div className="shell">
            <header className="topbar">
                <div className="container topbar__inner">
                    <Logo size={30} />
                    <nav className={`topnav ${open ? 'is-open' : ''}`} aria-label="Primary">
                        {NAV.map((n) => (
                            <Link
                                key={n.to}
                                href={n.to}
                                className={`topnav__link ${isActive(n.to, n.end) ? 'is-active' : ''}`}
                            >
                                {n.label}
                            </Link>
                        ))}
                        {user?.role === 'admin' && (
                            <Link
                                href="/admin"
                                className={`topnav__link topnav__link--admin ${pathname.startsWith('/admin') ? 'is-active' : ''}`}
                            >
                                Admin
                            </Link>
                        )}
                    </nav>
                    <div className="topbar__right">
                        <Link href="/profile" className="avatar" aria-label="Profile">
                            <span>{(user?.name ?? '?').slice(0, 1).toUpperCase()}</span>
                        </Link>
                        <button
                            className="iconbtn topbar__burger"
                            aria-expanded={open}
                            aria-label="Toggle menu"
                            onClick={() => setOpen((v) => !v)}
                        >
                            <span />
                            <span />
                            <span />
                        </button>
                    </div>
                </div>
            </header>

            <main className="shell__main container">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={pathname}
                        initial={reduced ? false : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? undefined : { opacity: 0, y: -8 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    >
                        {children}
                    </motion.div>
                </AnimatePresence>
            </main>

            <footer className="site-footer">
                <div className="container site-footer__inner">
                    <span>© {new Date().getFullYear()} Akawo. Saving together, the Nigerian way.</span>
                    <button className="linkish" onClick={onLogout} disabled={signingOut}>
                        {signingOut ? 'Signing out…' : 'Sign out'}
                    </button>
                </div>
            </footer>
        </div>
    );
}
