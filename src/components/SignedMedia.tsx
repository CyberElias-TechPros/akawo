'use client';

import { useEffect, useState } from 'react';
import { fetchBlob } from '@/lib/api/client';

export function SignedMedia({
    src,
    alt = '',
    kind = 'image',
}: {
    src: string | null | undefined;
    alt?: string;
    kind?: 'image' | 'video';
}) {
    const [url, setUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!src) {
            setUrl(null);
            return;
        }
        let objectUrl: string | null = null;
        let cancelled = false;
        (async () => {
            try {
                const blob = await fetchBlob(src);
                if (cancelled) return;
                objectUrl = URL.createObjectURL(blob);
                setUrl(objectUrl);
            } catch {
                if (!cancelled) setError('Unable to load media');
            }
        })();
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [src]);

    if (!src) return null;
    if (error) return <p className="form-error">{error}</p>;
    if (!url) return <div className="page-loader"><span className="spinner" /></div>;
    if (kind === 'video') {
        return <video src={url} controls playsInline style={{ width: '100%', borderRadius: 12 }} />;
    }
    return <img src={url} alt={alt} style={{ width: '100%', borderRadius: 12, display: 'block' }} />;
}
