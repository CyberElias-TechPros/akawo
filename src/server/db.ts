import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { INIT_SCHEMA_SQL } from './db/schema';

/**
 * Relational database layer backed by Node's built-in SQLite (`node:sqlite`).
 *
 * - Zero native npm compilation dependencies.
 * - Persisted in `.data/akawo.db` in development/production (configurable via
 *   `DATABASE_PATH`, or `:memory:` in unit/integration tests).
 * - WAL journal mode + foreign keys enabled; schema auto-bootstraps idempotently.
 */

export interface AppDatabase {
    raw: DatabaseSync;
}

const MIGRATIONS: Array<{ version: number; sql: string }> = [
    { version: 1, sql: INIT_SCHEMA_SQL },
];

function statementsOf(script: string): string[] {
    return script
        .split(';')
        .map((s) => s.trim())
        .filter((s) => {
            if (!s) return false;
            return s.split('\n').some((line) => line.trim() !== '' && !line.trim().startsWith('--'));
        });
}

const globalForDb = globalThis as unknown as {
    __akawoDb?: AppDatabase;
    __akawoDbPath?: string;
};

export function resolveDbPath(): string {
    const configured = process.env.DATABASE_PATH?.trim();
    if (configured === ':memory:') return ':memory:';
    if (configured) return path.resolve(process.cwd(), configured);
    if (process.env.NODE_ENV === 'test') return ':memory:';
    // On read-only serverless filesystems (e.g. Vercel without mounted volume), fall back to /tmp
    const defaultDir = path.resolve(process.cwd(), '.data');
    try {
        fs.mkdirSync(defaultDir, { recursive: true });
        return path.join(defaultDir, 'akawo.db');
    } catch {
        const tmpDir = path.join('/tmp', 'akawo-data');
        fs.mkdirSync(tmpDir, { recursive: true });
        return path.join(tmpDir, 'akawo.db');
    }
}

function initDatabase(dbPath: string): AppDatabase {
    if (dbPath !== ':memory:') {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const raw = new DatabaseSync(dbPath);
    raw.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:') {
        raw.exec('PRAGMA journal_mode = WAL;');
        raw.exec('PRAGMA busy_timeout = 5000;');
    }

    // Bootstrap migrations idempotently
    raw.exec(
        `CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);`,
    );
    const appliedRows = raw.prepare(`SELECT version FROM _migrations`).all() as Array<{ version: number }>;
    const applied = new Set(appliedRows.map((r) => Number(r.version)));

    for (const m of MIGRATIONS) {
        if (applied.has(m.version)) continue;
        raw.exec('BEGIN');
        try {
            for (const stmt of statementsOf(m.sql)) {
                raw.exec(stmt);
            }
            raw.prepare(`INSERT INTO _migrations (version, applied_at) VALUES (?, ?)`).run(
                m.version,
                new Date().toISOString(),
            );
            raw.exec('COMMIT');
        } catch (err) {
            raw.exec('ROLLBACK');
            throw err;
        }
    }

    return { raw };
}

export function getDb(): AppDatabase {
    const dbPath = resolveDbPath();
    if (!globalForDb.__akawoDb || globalForDb.__akawoDbPath !== dbPath) {
        globalForDb.__akawoDb = initDatabase(dbPath);
        globalForDb.__akawoDbPath = dbPath;
    }
    return globalForDb.__akawoDb;
}

function toSqlParam(v: unknown): SQLInputValue {
    if (v === undefined || v === null) return null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'bigint') return v;
    if (v instanceof Uint8Array) return v;
    return String(v);
}

function plainRow<T>(row: Record<string, unknown> | undefined): T | null {
    if (!row) return null;
    return { ...row } as T;
}

export async function all<T = Record<string, unknown>>(
    db: AppDatabase,
    sql: string,
    ...params: unknown[]
): Promise<T[]> {
    const rows = db.raw.prepare(sql).all(...params.map(toSqlParam)) as Array<Record<string, unknown>>;
    return rows.map((r) => ({ ...r }) as T);
}

export async function first<T = Record<string, unknown> | null>(
    db: AppDatabase,
    sql: string,
    ...params: unknown[]
): Promise<T> {
    const row = db.raw.prepare(sql).get(...params.map(toSqlParam)) as Record<string, unknown> | undefined;
    return plainRow<NonNullable<T>>(row) as T;
}

export async function run(
    db: AppDatabase,
    sql: string,
    ...params: unknown[]
): Promise<{ changes: number | bigint }> {
    const res = db.raw.prepare(sql).run(...params.map(toSqlParam));
    return { changes: res.changes };
}

/**
 * Run statements in a single SQLite transaction (all-or-nothing).
 */
export async function tx(
    db: AppDatabase,
    statements: Array<{ sql: string; params: unknown[] }>,
): Promise<void> {
    db.raw.exec('BEGIN IMMEDIATE');
    try {
        for (const s of statements) {
            db.raw.prepare(s.sql).run(...s.params.map(toSqlParam));
        }
        db.raw.exec('COMMIT');
    } catch (err) {
        try {
            db.raw.exec('ROLLBACK');
        } catch {
            /* ignore rollback failure */
        }
        throw err;
    }
}
