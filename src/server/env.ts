import { getDb, type AppDatabase } from './db';
import { getMediaStore, getRateLimitCache, type MediaStore, type RateLimitCache } from './storage';

/** Server environment and bindings for the Akawo Next.js API. */
export interface Env {
    DB: AppDatabase;
    BUCKET: MediaStore;
    CACHE: RateLimitCache;

    /**
     * 'true' only in local dev / test. Gates dev-only helper endpoints
     * (admin bootstrap, test reset, manual cron trigger).
     */
    LOCAL_DEV: string;

    APP_NAME: string;
    /** Comma-separated list of origins allowed for CORS (besides same-origin). */
    FRONTEND_ORIGIN: string;
    ACCESS_TOKEN_TTL_MIN: string;
    REFRESH_TOKEN_TTL_DAYS: string;

    /** 'mock' (default, demo gateway) | 'paystack' */
    GATEWAY_MODE: string;
    PAYSTACK_CURRENCY: string;
    PAYSTACK_SECRET_KEY?: string;
    PAYSTACK_WEBHOOK_SECRET?: string;

    /** 'outbox' (default, records emails in DB) | 'resend' */
    MAIL_PROVIDER: string;
    RESEND_API_KEY?: string;
    MAIL_FROM: string;

    /** 'manual' (default, admin reviews) | 'api' (external face/liveness provider) */
    FACE_MODE: string;
    FACE_API_URL?: string;
    FACE_API_KEY?: string;
    LIVENESS_API_URL?: string;
    LIVENESS_API_KEY?: string;

    /** When true (dev), forgot-password and register responses include dev URLs directly. */
    EXPOSE_RESET_LINKS: string;

    JWT_ACCESS_SECRET: string;
    JWT_REFRESH_SECRET: string;

    CRON_SECRET?: string;
}

const DEV_FALLBACK_ACCESS = 'akawo-dev-only-jwt-access-secret-do-not-use-in-prod-012345';
const DEV_FALLBACK_REFRESH = 'akawo-dev-only-jwt-refresh-secret-do-not-use-in-prod-678901';

export function buildEnv(): Env {
    const isProd = process.env.NODE_ENV === 'production';
    const localDev =
        process.env.LOCAL_DEV ??
        (process.env.NODE_ENV === 'test' || !isProd ? 'true' : 'false');
    const exposeLinks =
        process.env.EXPOSE_RESET_LINKS ??
        (process.env.NODE_ENV === 'test' || !isProd ? 'true' : 'false');

    const accessSecret = process.env.JWT_ACCESS_SECRET || (!isProd ? DEV_FALLBACK_ACCESS : '');
    const refreshSecret = process.env.JWT_REFRESH_SECRET || (!isProd ? DEV_FALLBACK_REFRESH : '');

    if (!accessSecret || !refreshSecret) {
        throw new Error(
            'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be configured in production',
        );
    }

    return {
        DB: getDb(),
        BUCKET: getMediaStore(),
        CACHE: getRateLimitCache(),
        LOCAL_DEV: localDev,
        APP_NAME: process.env.APP_NAME || 'Akawo',
        FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:3000',
        ACCESS_TOKEN_TTL_MIN: process.env.ACCESS_TOKEN_TTL_MIN || '15',
        REFRESH_TOKEN_TTL_DAYS: process.env.REFRESH_TOKEN_TTL_DAYS || '30',
        GATEWAY_MODE: process.env.GATEWAY_MODE || 'mock',
        PAYSTACK_CURRENCY: process.env.PAYSTACK_CURRENCY || 'NGN',
        PAYSTACK_SECRET_KEY: process.env.PAYSTACK_SECRET_KEY,
        PAYSTACK_WEBHOOK_SECRET: process.env.PAYSTACK_WEBHOOK_SECRET,
        MAIL_PROVIDER: process.env.MAIL_PROVIDER || 'outbox',
        RESEND_API_KEY: process.env.RESEND_API_KEY,
        MAIL_FROM: process.env.MAIL_FROM || 'Akawo <onboarding@resend.dev>',
        FACE_MODE: process.env.FACE_MODE || 'manual',
        FACE_API_URL: process.env.FACE_API_URL,
        FACE_API_KEY: process.env.FACE_API_KEY,
        LIVENESS_API_URL: process.env.LIVENESS_API_URL,
        LIVENESS_API_KEY: process.env.LIVENESS_API_KEY,
        EXPOSE_RESET_LINKS: exposeLinks,
        JWT_ACCESS_SECRET: accessSecret,
        JWT_REFRESH_SECRET: refreshSecret,
        CRON_SECRET: process.env.CRON_SECRET,
    };
}

export const ACCESS_TTL_MIN = (env: Env) =>
    Math.max(5, parseInt(env.ACCESS_TOKEN_TTL_MIN || '15', 10) || 15);
export const REFRESH_TTL_DAYS = (env: Env) =>
    Math.max(1, parseInt(env.REFRESH_TOKEN_TTL_DAYS || '30', 10) || 30);

export const allowedOrigins = (env: Env): string[] =>
    (env.FRONTEND_ORIGIN || '')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
