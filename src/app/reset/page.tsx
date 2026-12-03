import { redirect } from 'next/navigation';

export default async function ResetRedirect({
    searchParams,
}: {
    searchParams: Promise<{ token?: string }>;
}) {
    const q = await searchParams;
    const token = q.token ? `?token=${encodeURIComponent(q.token)}` : '';
    redirect(`/reset-password${token}`);
}
