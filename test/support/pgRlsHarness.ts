/**
 * Real-PostgreSQL RLS harness.
 *
 * Starts (or reuses) a local PostgreSQL 16 server, creates a fresh database,
 * loads the Supabase auth shim (test/support/supabase-auth-shim.sql) and the
 * app's real schema (supabase/schema.sql), then runs SQL AS a given learner the
 * same way PostgREST does: `SET LOCAL ROLE authenticated|anon` plus the JWT
 * claims in `request.jwt.claims`. This exercises the actual RLS policies in a
 * real database engine. It is not hosted Supabase (no GoTrue / PostgREST).
 */

import { execFileSync, spawn, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = path.resolve(__dirname, '..', '..');
const IS_WIN = process.platform === 'win32';
const EXE = IS_WIN ? '.exe' : '';

export interface PgTarget {
  host: string; // socket dir
  port: string;
  db: string;
}

export type Actor = { kind: 'user'; id: string } | { kind: 'anon' } | { kind: 'superuser' };

export interface SqlResult {
  ok: boolean;
  rows: string[];
  error?: string;
  sqlstate?: string;
}

function findPgBin(): string | null {
  const candidates = IS_WIN
    ? [
        'C:\\Program Files\\PostgreSQL\\18\\bin',
        'C:\\Program Files\\PostgreSQL\\17\\bin',
        'C:\\Program Files\\PostgreSQL\\16\\bin',
        'C:\\Program Files\\PostgreSQL\\15\\bin',
      ]
    : ['/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/18/bin', '/usr/lib/postgresql/15/bin'];
  for (const dir of candidates) {
    const hasBins = fs.existsSync(path.join(dir, `pg_ctl${EXE}`)) && fs.existsSync(path.join(dir, `initdb${EXE}`));
    const hasShare = !IS_WIN || fs.existsSync(path.join(dir, '..', 'share', 'postgres.bki'));
    if (hasBins && hasShare) return dir;
  }
  return null;
}

function hasPsql(): boolean {
  return spawnSync(`psql${EXE}`, ['--version']).status === 0;
}

function asPostgres(cmd: string, args: string[], ignoreStdio = false) {
  const stdio = ignoreStdio ? ('ignore' as const) : ('pipe' as const);
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
  if (isRoot) return execFileSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { stdio });
  return execFileSync(cmd, args, { stdio });
}

/** Returns a reason string when a real PostgreSQL cannot be used here. */
export function pgUnavailableReason(): string | null {
  if (process.env.XP_PG_SOCKET_DIR && process.env.XP_PG_PORT) return hasPsql() ? null : 'psql client not installed';
  if (!hasPsql()) return 'psql client not installed';
  if (!findPgBin()) return 'PostgreSQL server binaries (initdb/pg_ctl) not installed';
  return null;
}

export function ensureServer(): { host: string; port: string } {
  if (process.env.XP_PG_SOCKET_DIR && process.env.XP_PG_PORT) {
    return { host: process.env.XP_PG_SOCKET_DIR, port: process.env.XP_PG_PORT };
  }
  const bin = findPgBin()!;
  const base = process.env.XP_PG_BASE_DIR || path.join(os.tmpdir(), 'xp-pg-test');
  const port = process.env.XP_PG_TEST_PORT || '54339';
  const host = IS_WIN ? '127.0.0.1' : base;
  const dataDir = path.join(base, 'data');
  fs.mkdirSync(base, { recursive: true });
  if (!IS_WIN) {
    try {
      execFileSync('chown', ['postgres', base], { stdio: 'pipe' });
    } catch {
      /* not root: the current user owns it */
    }
  }
  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    asPostgres(path.join(bin, `initdb${EXE}`), ['-D', dataDir, '-A', 'trust', '-U', 'postgres', '-E', 'UTF8']);
  }
  const ready = spawnSync(`psql${EXE}`, ['-h', host, '-p', port, '-U', 'postgres', '-Atc', 'select 1']);
  if (ready.status !== 0) {
    const pgOpts = IS_WIN
      ? `-p ${port} -c listen_addresses=127.0.0.1`
      : `-p ${port} -k ${base} -c listen_addresses=''`;
    asPostgres(path.join(bin, `pg_ctl${EXE}`), [
      '-D', dataDir, '-o', pgOpts, '-l', path.join(base, 'log'), '-w', 'start',
    ], true);
  }
  return { host, port };
}

function psql(target: { host: string; port: string; db?: string }, sql: string): SqlResult {
  const res = spawnSync(
    `psql${EXE}`,
    ['-h', target.host, '-p', target.port, '-U', 'postgres', '-d', target.db || 'postgres', '-X', '-q', '-At',
      '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'],
    { input: `\\set VERBOSITY verbose\n${sql}`, encoding: 'utf8' }
  );
  const rows = (res.stdout || '').split(/\r?\n/).filter((l) => l.length > 0);
  if (res.status === 0) return { ok: true, rows };
  const err = res.stderr || '';
  const m = err.match(/ERROR:\s+([0-9A-Z]{5}):/);
  return { ok: false, rows, error: err.trim().split(/\r?\n/)[0], sqlstate: m?.[1] };
}

export function createDatabase(server: { host: string; port: string }, name: string): PgTarget {
  const safe = name.replace(/[^a-z0-9_]/g, '_');
  psql(server, `DROP DATABASE IF EXISTS ${safe};`);
  const created = psql(server, `CREATE DATABASE ${safe};`);
  if (!created.ok) throw new Error(`createdb failed: ${created.error}`);
  const target = { ...server, db: safe };
  const files = ['test/support/supabase-auth-shim.sql', 'supabase/schema.sql'];
  for (const mig of [
    'supabase/migrations/20261220_001_phase0_rls_hardening.sql',
    'supabase/migrations/20261220_002_phase1_universal_lessons.sql',
    'supabase/migrations/20261220_003_phase2_xira_foundation.sql',
    'supabase/migrations/20261226_004_phase3_adaptive_mastery.sql',
    'supabase/migrations/20261226_005_phase3a1_multimedia_cache.sql',
    'supabase/migrations/20261226_006_phase3a2_generative_image_jobs.sql',
    'supabase/migrations/20261227_007_phase4_performance_indexes.sql',
    'supabase/migrations/20261227_008_phase41_xpedition_identity.sql',
  ]) {
    if (fs.existsSync(path.join(ROOT, mig))) {
      files.push(mig);
    }
  }
  for (const file of files) {
    const loaded = psql(target, fs.readFileSync(path.join(ROOT, file), 'utf8'));
    if (!loaded.ok) throw new Error(`loading ${file} failed: ${loaded.error}`);
  }
  return target;
}

export function dropDatabase(server: { host: string; port: string }, db: string): void {
  psql(server, `DROP DATABASE IF EXISTS ${db};`);
}

/**
 * Runs `sql` in one transaction as `actor`, exactly as PostgREST would:
 * the request role plus verified JWT claims. Superuser bypasses RLS (setup only).
 */
export function runAs(target: PgTarget, actor: Actor, sql: string): SqlResult {
  const nullSink = IS_WIN ? 'NUL' : '/dev/null';
  let prelude = '';
  if (actor.kind === 'user') {
    const claims = JSON.stringify({ sub: actor.id, role: 'authenticated' }).replace(/'/g, "''");
    prelude = `SET LOCAL ROLE authenticated;\nSELECT set_config('request.jwt.claims', '${claims}', true) \\g ${nullSink}\n`;
  } else if (actor.kind === 'anon') {
    prelude = `SET LOCAL ROLE anon;\nSELECT set_config('request.jwt.claims', '{"role":"anon"}', true) \\g ${nullSink}\n`;
  }
  return psql(target, `BEGIN;\n${prelude}${sql}\nCOMMIT;`);
}

/** Executes a SQL file (relative to workspace root) as superuser on the target DB. */
export function applySqlFile(target: PgTarget, relPath: string): SqlResult {
  const fullPath = path.join(ROOT, relPath);
  return psql(target, fs.readFileSync(fullPath, 'utf8'));
}

/** Async psql execution for testing true parallel concurrent PostgreSQL transactions. */
export function runAsAsync(target: PgTarget, actor: Actor, sql: string): Promise<SqlResult> {
  const nullSink = IS_WIN ? 'NUL' : '/dev/null';
  let prelude = '';
  if (actor.kind === 'user') {
    const claims = JSON.stringify({ sub: actor.id, role: 'authenticated' }).replace(/'/g, "''");
    prelude = `SET LOCAL ROLE authenticated;\nSELECT set_config('request.jwt.claims', '${claims}', true) \\g ${nullSink}\n`;
  } else if (actor.kind === 'anon') {
    prelude = `SET LOCAL ROLE anon;\nSELECT set_config('request.jwt.claims', '{"role":"anon"}', true) \\g ${nullSink}\n`;
  }
  const input = `\\set VERBOSITY verbose\nBEGIN;\n${prelude}${sql}\nCOMMIT;`;
  return new Promise((resolve) => {
    const child = spawn(
      `psql${EXE}`,
      [
        '-h', target.host,
        '-p', target.port,
        '-U', 'postgres',
        '-d', target.db,
        '-X', '-q', '-At',
        '-v', 'ON_ERROR_STOP=1',
        '-v', 'VERBOSITY=verbose',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += String(d); });
    child.stderr.on('data', (d) => { stderr += String(d); });
    child.on('close', (code) => {
      const rows = stdout.split(/\r?\n/).filter((l) => l.length > 0);
      if (code === 0) {
        resolve({ ok: true, rows });
      } else {
        const m = stderr.match(/ERROR:\s+([0-9A-Z]{5}):/);
        resolve({ ok: false, rows, error: stderr.trim().split(/\r?\n/)[0], sqlstate: m?.[1] });
      }
    });
    child.stdin.write(input);
    child.stdin.end();
  });
}
