import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { ApiError } from '../util/http';
import { verifyJwt } from '../util/crypto';
import { requireUser, userOf } from '../auth';

const app = new Hono<AppEnv>();

app.get('/*', requireUser, async (c) => {
    const env = c.get('env');
    const token = c.req.query('token');
    if (!token) throw ApiError.unauthorized('Signed token required');

    const payload = await verifyJwt(token, env.JWT_ACCESS_SECRET);
    if (!payload) throw ApiError.unauthorized('Token expired or invalid');

    const [subjectId, subjectRole] = String(payload.sub).split(':');
    const isSubjectAdmin = subjectRole === 'admin';

    const user = userOf(c);
    if (subjectId !== user.id || isSubjectAdmin !== (user.role === 'admin')) {
        throw ApiError.forbidden('This media URL was not issued for you');
    }

    const key = c.req.path.replace(/^\/api\/media\//, '').replace(/^\/+/, '');
    if (!key || key.includes('..')) throw ApiError.badRequest('Invalid key');

    const obj = await env.BUCKET.head(key);
    if (!obj) throw ApiError.notFound('Media not found');

    const owner = obj.customMetadata?.owner ?? '';
    const isOwner = subjectId === owner;
    if (!isOwner && !isSubjectAdmin) throw ApiError.forbidden();

    const body = await env.BUCKET.get(key);
    if (!body) throw ApiError.notFound('Media not found');

    const contentType = obj.httpMetadata?.contentType || 'application/octet-stream';
    return new Response(Buffer.from(body), {
        headers: {
            'Content-Type': contentType,
            'Content-Length': String(obj.size),
            'Cache-Control': 'private, max-age=60',
            'Content-Disposition': `inline; filename="${key.split('/').pop()}"`,
        },
    });
});

export default app;
