'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';

export function RequireAuth({
    children,
    role,
    admin = false,
}: {
    children: ReactNode;
    role?: 'admin';
    admin?: boolean;
}) {
    const { user, loading } = useAuth();
    const pathname = usePathname();
    const router = useRouter();
    const needAdmin = admin || role === 'admin';

    useEffect(() => {
        if (loading) return;
        if (!user) {
            router.replace(`/login?from=${encodeURIComponent(pathname)}`);
            return;
        }
        if (user.status === 'suspended') {
            router.replace('/login?suspended=1');
            return;
        }
        if (needAdmin && user.role !== 'admin') {
            router.replace('/dashboard');
        }
    }, [loading, user, needAdmin, pathname, router]);

    if (loading) return <div className="page-loader" aria-busy="true" />;
    if (!user) return <div className="page-loader" aria-busy="true" />;
    if (needAdmin && user.role !== 'admin') return <div className="page-loader" aria-busy="true" />;
    if (user.status === 'suspended') return <div className="page-loader" aria-busy="true" />;
    return <>{children}</>;
}
