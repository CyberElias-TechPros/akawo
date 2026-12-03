import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';

/**
 * Private media object storage + rate-limit cache abstractions for Next.js.
 *
 * - MediaStore: persists KYC photos, liveness videos, and transfer proofs on disk
 *   under `.data/media` (or `/tmp/akawo-media` on read-only serverless fs, or in-memory
 *   during tests) along with sidecar JSON metadata (`contentType`, `customMetadata`).
 * - RateLimitCache: TTL key-value store used for fixed-window rate limiting.
 */

export interface StoredMediaMeta {
    size: number;
    httpMetadata?: { contentType?: string };
    customMetadata?: Record<string, string>;
}

export interface MediaStore {
    put(
        key: string,
        bytes: Uint8Array,
        options?: {
            httpMetadata?: { contentType?: string };
            customMetadata?: Record<string, string>;
        },
    ): Promise<void>;
    head(key: string): Promise<StoredMediaMeta | null>;
    get(key: string): Promise<Uint8Array | null>;
    clearAll(): Promise<void>;
}

export interface RateLimitCache {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    delete(key: string): Promise<void>;
    clearAll(): Promise<void>;
}

/* ----------------------------- Disk MediaStore ----------------------------- */

function resolveMediaRoot(): string | null {
    const configured = process.env.MEDIA_DIR?.trim();
    if (configured === ':memory:') return null;
    if (configured) return path.resolve(process.cwd(), configured);
    if (process.env.NODE_ENV === 'test') return null;

    const defaultDir = path.resolve(process.cwd(), '.data', 'media');
    try {
        fsSync.mkdirSync(defaultDir, { recursive: true });
        return defaultDir;
    } catch {
        const tmpDir = path.join('/tmp', 'akawo-media');
        fsSync.mkdirSync(tmpDir, { recursive: true });
        return tmpDir;
    }
}

class MemoryMediaStore implements MediaStore {
    private items = new Map<string, { bytes: Uint8Array; meta: StoredMediaMeta }>();

    async put(
        key: string,
        bytes: Uint8Array,
        options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> },
    ): Promise<void> {
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        this.items.set(key, {
            bytes: copy,
            meta: {
                size: copy.byteLength,
                httpMetadata: options?.httpMetadata,
                customMetadata: options?.customMetadata,
            },
        });
    }

    async head(key: string): Promise<StoredMediaMeta | null> {
        return this.items.get(key)?.meta ?? null;
    }

    async get(key: string): Promise<Uint8Array | null> {
        const found = this.items.get(key);
        return found ? new Uint8Array(found.bytes) : null;
    }

    async clearAll(): Promise<void> {
        this.items.clear();
    }
}

class DiskMediaStore implements MediaStore {
    constructor(private readonly rootDir: string) {}

    private safePaths(key: string): { dataPath: string; metaPath: string } {
        const clean = key.replace(/^\/+/, '');
        if (!clean || clean.includes('..')) {
            throw new Error('Invalid media key');
        }
        const dataPath = path.resolve(this.rootDir, clean);
        const rel = path.relative(this.rootDir, dataPath);
        if (rel.startsWith('..') || path.isAbsolute(rel)) {
            throw new Error('Media path traversal blocked');
        }
        return { dataPath, metaPath: `${dataPath}.meta.json` };
    }

    async put(
        key: string,
        bytes: Uint8Array,
        options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> },
    ): Promise<void> {
        const { dataPath, metaPath } = this.safePaths(key);
        await fs.mkdir(path.dirname(dataPath), { recursive: true });
        await fs.writeFile(dataPath, bytes);
        const meta: StoredMediaMeta = {
            size: bytes.byteLength,
            httpMetadata: options?.httpMetadata,
            customMetadata: options?.customMetadata,
        };
        await fs.writeFile(metaPath, JSON.stringify(meta), 'utf8');
    }

    async head(key: string): Promise<StoredMediaMeta | null> {
        try {
            const { dataPath, metaPath } = this.safePaths(key);
            const [stat, rawMeta] = await Promise.all([
                fs.stat(dataPath),
                fs.readFile(metaPath, 'utf8').catch(() => null),
            ]);
            const parsed = rawMeta ? (JSON.parse(rawMeta) as Partial<StoredMediaMeta>) : {};
            return {
                size: stat.size,
                httpMetadata: parsed.httpMetadata,
                customMetadata: parsed.customMetadata,
            };
        } catch {
            return null;
        }
    }

    async get(key: string): Promise<Uint8Array | null> {
        try {
            const { dataPath } = this.safePaths(key);
            const buf = await fs.readFile(dataPath);
            return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
        } catch {
            return null;
        }
    }

    async clearAll(): Promise<void> {
        await fs.rm(this.rootDir, { recursive: true, force: true }).catch(() => {});
        await fs.mkdir(this.rootDir, { recursive: true });
    }
}

/* ----------------------------- RateLimitCache ----------------------------- */

class MemoryRateLimitCache implements RateLimitCache {
    private store = new Map<string, { value: string; expiresAt: number | null }>();

    async get(key: string): Promise<string | null> {
        const entry = this.store.get(key);
        if (!entry) return null;
        if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
            this.store.delete(key);
            return null;
        }
        return entry.value;
    }

    async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
        const expiresAt = options?.expirationTtl ? Date.now() + options.expirationTtl * 1000 : null;
        this.store.set(key, { value, expiresAt });
    }

    async delete(key: string): Promise<void> {
        this.store.delete(key);
    }

    async clearAll(): Promise<void> {
        this.store.clear();
    }
}

const globalForStorage = globalThis as unknown as {
    __akawoMedia?: MediaStore;
    __akawoCache?: RateLimitCache;
};

export function getMediaStore(): MediaStore {
    if (!globalForStorage.__akawoMedia) {
        const root = resolveMediaRoot();
        globalForStorage.__akawoMedia = root ? new DiskMediaStore(root) : new MemoryMediaStore();
    }
    return globalForStorage.__akawoMedia;
}

export function getRateLimitCache(): RateLimitCache {
    if (!globalForStorage.__akawoCache) {
        globalForStorage.__akawoCache = new MemoryRateLimitCache();
    }
    return globalForStorage.__akawoCache;
}
