import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { ApiError } from '../util/http';
import { run } from '../db';
import { runDueReminders } from '../services/reminders';

const app = new Hono<AppEnv>();

app.post('/reset', async (c) => {
    const env = c.get('env');
    if (env.LOCAL_DEV !== 'true') throw ApiError.notFound();

    const tables = [
        'payments',
        'contributions',
        'verifications',
        'notifications',
        'emails',
        'audit_logs',
        'refresh_tokens',
        'email_verifications',
        'password_resets',
        'users',
    ];
    for (const t of tables) {
        await run(env.DB, `DELETE FROM ${t}`);
    }
    await env.CACHE.clearAll();
    await env.BUCKET.clearAll();

    return c.json({ success: true, data: { reset: true } });
});

app.post('/run-cron', async (c) => {
    const env = c.get('env');
    if (env.LOCAL_DEV !== 'true') throw ApiError.notFound();
    const result = await runDueReminders(env);
    return c.json({ success: true, data: result });
});

export default app;
