'use client';

import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppShell } from '@/components/AppShell';

export default function MemberLayout({ children }: { children: React.ReactNode }) {
    return (
        <RequireAuth>
            <AppShell>{children}</AppShell>
        </RequireAuth>
    );
}
