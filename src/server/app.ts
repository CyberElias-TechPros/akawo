import { Hono } from 'hono';
import { allowedOrigins, buildEnv, type Env } from './env';
import type { AppEnv } from './types';
import {
    ApiError,
    corsHeaders,
    isPreflight,
    securityHeaders,
} from './util/http';
import { randomId } from './util/crypto';
import { runDueReminders } from './services/reminders';
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import contributionRoutes from './routes/contributions';
import paymentRoutes from './routes/payments';
import verificationRoutes from './routes/verification';
import adminRoutes from './routes/admin';
import notificationRoutes from './routes/notifications';
import mediaRoutes from './routes/media';
import testResetRoutes from './routes/testReset';

const app = new Hono<AppEnv>();

/** Inject Env into Hono context (replaces Cloudflare `c.env` bindings). */
app.use('*', async (c, next) => {
    if (!c.get('env')) {
        c.set('env', buildEnv());
    }
    const requestId = c.req.header('x-request-id') || randomId();
    c.header('X-Request-Id', requestId);
    c.set('requestId', requestId);
    const start = Date.now();
    await next();
    const ms = Date.now() - start;
    console.log(`${c.req.method} ${new URL(c.req.url).pathname} ${c.res.status} ${ms}ms req=${requestId}`);
});

app.use('*', async (c, next) => {
    const headers = corsHeaders(c.req.raw, allowedOrigins(c.get('env')));
    for (const [k, v] of Object.entries(headers)) c.header(k, v);
    if (isPreflight(c.req.raw)) {
        return c.body(null, 204, headers);
    }
    await next();
});

app.use('*', async (c, next) => {
    for (const [k, v] of Object.entries(securityHeaders())) c.header(k, v);
    await next();
});

app.get('/api/health', (c) =>
    c.json({
        success: true,
        data: {
            status: 'ok',
            app: c.get('env').APP_NAME,
            time: new Date().toISOString(),
            gatewayMode: c.get('env').GATEWAY_MODE === 'paystack' ? 'paystack' : 'mock',
            mailProvider: c.get('env').MAIL_PROVIDER,
        },
    }),
);

app.get('/api/config', (c) =>
    c.json({
        success: true,
        data: {
            appName: c.get('env').APP_NAME,
            currency: c.get('env').PAYSTACK_CURRENCY || 'NGN',
            gatewayMode:
                c.get('env').GATEWAY_MODE === 'paystack' && c.get('env').PAYSTACK_SECRET_KEY
                    ? 'paystack'
                    : 'mock',
            faceMode: c.get('env').FACE_MODE,
            minContribution: 1,
            maxContribution: 10_000_000,
        },
    }),
);

app.route('/api/auth', authRoutes);
app.route('/api/users', userRoutes);
app.route('/api/contributions', contributionRoutes);
app.route('/api/payments', paymentRoutes);
app.route('/api/verification', verificationRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/notifications', notificationRoutes);
app.route('/api/media', mediaRoutes);
app.route('/api/test', testResetRoutes);

app.post('/api/cron/reminders', async (c) => {
    const env = c.get('env');
    const secret = env.CRON_SECRET;
    if (env.LOCAL_DEV !== 'true') {
        const header = c.req.header('authorization') || '';
        if (!secret || header !== `Bearer ${secret}`) {
            throw ApiError.unauthorized('Invalid cron secret');
        }
    }
    const result = await runDueReminders(env);
    return c.json({ success: true, data: result });
});

app.notFound((c) =>
    c.json({ success: false, error: { code: 'not_found', message: 'Route not found' } }, 404),
);

app.onError((err, c) => {
    const requestId = c.get('requestId') as string | undefined;
    if (err instanceof ApiError) {
        return c.json(
            {
                success: false,
                error: { code: err.code, message: err.message, requestId },
            },
            err.status as never,
        );
    }
    const msg = err instanceof Error ? err.message : 'Internal server error';
    const isBody = /payload too large/i.test(msg);
    const status = isBody ? 413 : 500;
    if (status === 500) console.error(`[error] req=${requestId}`, err);
    return c.json(
        {
            success: false,
            error: {
                code: isBody ? 'payload_too_large' : 'internal_error',
                message: isBody ? 'Payload too large' : 'Something went wrong on our side. Please try again.',
                requestId,
            },
        },
        status as never,
    );
});

export default app;

export async function runReminders(env?: Env): Promise<void> {
    await runDueReminders(env ?? buildEnv());
}
