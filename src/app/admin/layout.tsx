'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppShell } from '@/components/AppShell';

const ITEMS = [
    { to: '/admin', label: 'Overview', end: true },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/verifications', label: 'KYC queue' },
    { to: '/admin/payments', label: 'Payments' },
    { to: '/admin/emails', label: 'Email outbox' },
    { to: '/admin/audit', label: 'Audit log' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    return (
        <RequireAuth role="admin">
            <AppShell>
                <div>
                    <div className="page-head" style={{ marginTop: 22 }}>
                        <span className="eyebrow">Admin console</span>
                        <h1>Platform overview</h1>
                    </div>
                    <nav className="admin-nav" aria-label="Admin sections">
                        {ITEMS.map((i) => {
                            const active = i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(i.to + '/');
                            return (
                                <Link key={i.to} href={i.to} className={active ? 'is-active' : ''}>
                                    {i.label}
                                </Link>
                            );
                        })}
                    </nav>
                    {children}
                </div>
            </AppShell>
        </RequireAuth>
    );
}
