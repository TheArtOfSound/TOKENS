/**
 * Local SQLite event ledger.
 *
 * Uses node:sqlite (built into Node 22) so this adds no dependency and no native
 * build step. WAL mode so a long scan never blocks a reader.
 *
 * Three things live here:
 *   events              deduplicated canonical events, keyed by eventId
 *   source_checkpoints  per-file read position, so a rescan is incremental
 *   schema_migrations   applied migrations, with real up/down SQL
 *
 * The ledger holds DERIVED data only — token counts, timestamps, pseudonyms.
 * No prompt text, no response text, no paths. It never leaves the machine and is
 * gitignored. Deleting it loses nothing that cannot be rebuilt from the logs.
 */

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { CanonicalEvent } from './events';

/** Machine timezone, resolved once. */
const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** YYYY-MM-DD in the machine's timezone. 'en-CA' formats as ISO by default. */
export function toLocalDate(iso: string, timeZone: string = LOCAL_TZ): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export const LEDGER_DIR = process.env.TOKENS_CACHE_DIR?.trim() || path.join(process.cwd(), '.tokens-cache');
export const LEDGER_FILE = path.join(LEDGER_DIR, 'ledger.db');

export interface Migration {
  id: number;
  name: string;
  up: string;
  down: string;
}

/**
 * Migrations are append-only. Never edit an applied migration — add a new one.
 * Every migration ships a `down` so a bad release can be rolled back.
 */
export const MIGRATIONS: Migration[] = [
  {
    id: 1,
    name: 'create_events_and_checkpoints',
    up: `
      CREATE TABLE IF NOT EXISTS events (
        event_id              TEXT PRIMARY KEY,
        event_schema_version  TEXT NOT NULL,
        occurred_at           TEXT NOT NULL,
        ingested_at           TEXT NOT NULL,
        provider              TEXT NOT NULL,
        model                 TEXT,
        input_tokens          INTEGER NOT NULL DEFAULT 0,
        output_tokens         INTEGER NOT NULL DEFAULT 0,
        cache_creation_tokens INTEGER NOT NULL DEFAULT 0,
        cache_read_tokens     INTEGER NOT NULL DEFAULT 0,
        total_tokens          INTEGER NOT NULL DEFAULT 0,
        measurement_class     TEXT NOT NULL,
        confidence            TEXT NOT NULL,
        session_pseudonym     TEXT,
        source_fingerprint    TEXT NOT NULL,
        adapter               TEXT NOT NULL,
        adapter_version       TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_events_occurred ON events(occurred_at);
      CREATE INDEX IF NOT EXISTS idx_events_provider_day ON events(provider, occurred_at);

      CREATE TABLE IF NOT EXISTS source_checkpoints (
        source_fingerprint TEXT PRIMARY KEY,
        adapter            TEXT NOT NULL,
        byte_offset        INTEGER NOT NULL DEFAULT 0,
        file_size          INTEGER NOT NULL DEFAULT 0,
        file_inode         TEXT,
        file_mtime_ms      INTEGER NOT NULL DEFAULT 0,
        tail_digest        TEXT,
        format_version     TEXT,
        updated_at         TEXT NOT NULL
      );
    `,
    down: `
      DROP INDEX IF EXISTS idx_events_provider_day;
      DROP INDEX IF EXISTS idx_events_occurred;
      DROP TABLE IF EXISTS events;
      DROP TABLE IF EXISTS source_checkpoints;
    `,
  },
  {
    id: 2,
    name: 'add_local_date',
    /**
     * Events are bucketed into days by LOCAL date, not UTC.
     *
     * Bucketing on the UTC substring put evening work on the following day: for a
     * UTC-7 user, anything after 17:00 local. Measured against ccusage this showed
     * up as exactly equal-and-opposite errors on adjacent days (e.g. 2026-04-04
     * -139,659,940 and 2026-04-05 +139,659,940). Local date is also what a person
     * means by "what did I do Tuesday".
     *
     * Stored as a column rather than computed in SQL because SQLite has no IANA
     * timezone database; the collector computes it with Intl at insert time.
     */
    up: `
      ALTER TABLE events ADD COLUMN local_date TEXT;
      CREATE INDEX IF NOT EXISTS idx_events_local_date ON events(local_date, provider);
    `,
    down: `
      DROP INDEX IF EXISTS idx_events_local_date;
      ALTER TABLE events DROP COLUMN local_date;
    `,
  },
  {
    id: 3,
    name: 'add_origin_and_source',
    /**
     * `origin` separates locally-collected events ('local_log') from data a user
     * imported from another AI source ('imported'). This is the load-bearing
     * distinction for honesty: measured totals query origin='local_log' only, so
     * imported data can never inflate the "measured" headline. `source_label` is
     * the human name of an import (e.g. "ChatGPT export"). Existing rows default
     * to 'local_log'.
     */
    up: `
      ALTER TABLE events ADD COLUMN origin TEXT NOT NULL DEFAULT 'local_log';
      ALTER TABLE events ADD COLUMN source_label TEXT;
      CREATE INDEX IF NOT EXISTS idx_events_origin ON events(origin, source_label);
    `,
    down: `
      DROP INDEX IF EXISTS idx_events_origin;
      ALTER TABLE events DROP COLUMN source_label;
      ALTER TABLE events DROP COLUMN origin;
    `,
  },
];

export type EventOrigin = 'local_log' | 'imported';

export interface ImportedSource {
  sourceLabel: string;
  adapter: string;
  measurementClass: string;
  confidence: string;
  events: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  firstDate: string | null;
  lastDate: string | null;
  models: string[];
}

export interface SourceCheckpoint {
  sourceFingerprint: string;
  adapter: string;
  byteOffset: number;
  fileSize: number;
  fileInode: string | null;
  fileMtimeMs: number;
  tailDigest: string | null;
  formatVersion: string | null;
}

export class Ledger {
  private db: DatabaseSync;

  constructor(file: string = LEDGER_FILE) {
    if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    // WAL keeps readers unblocked during a long scan; NORMAL is the right
    // durability tradeoff for a rebuildable derived cache.
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL
    );`);
  }

  migrate(): number {
    const applied = new Set(
      (this.db.prepare('SELECT id FROM schema_migrations').all() as { id: number }[]).map((row) => row.id),
    );
    let count = 0;
    for (const migration of MIGRATIONS) {
      if (applied.has(migration.id)) continue;
      this.db.exec('BEGIN');
      try {
        this.db.exec(migration.up);
        this.db
          .prepare('INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)')
          .run(migration.id, migration.name, new Date().toISOString());
        this.db.exec('COMMIT');
        count += 1;
      } catch (error) {
        this.db.exec('ROLLBACK');
        throw error;
      }
    }
    return count;
  }

  /** Roll back the most recent migration. Exercised by the migration tests. */
  rollback(): number | null {
    const last = this.db
      .prepare('SELECT id FROM schema_migrations ORDER BY id DESC LIMIT 1')
      .get() as { id: number } | undefined;
    if (!last) return null;
    const migration = MIGRATIONS.find((m) => m.id === last.id);
    if (!migration) return null;
    this.db.exec('BEGIN');
    try {
      this.db.exec(migration.down);
      this.db.prepare('DELETE FROM schema_migrations WHERE id = ?').run(migration.id);
      this.db.exec('COMMIT');
      return migration.id;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  appliedMigrations(): number[] {
    return (this.db.prepare('SELECT id FROM schema_migrations ORDER BY id').all() as { id: number }[]).map((r) => r.id);
  }

  /**
   * Insert events, ignoring any eventId already present.
   * This is what makes repeated scans idempotent: re-reading the same log lines
   * inserts nothing and cannot inflate totals.
   */
  insertEvents(
    events: CanonicalEvent[],
    opts: { origin?: EventOrigin; sourceLabel?: string } = {},
  ): { inserted: number; duplicates: number } {
    if (!events.length) return { inserted: 0, duplicates: 0 };
    const origin: EventOrigin = opts.origin ?? 'local_log';
    const sourceLabel = opts.sourceLabel ?? null;
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO events (
        event_id, event_schema_version, occurred_at, ingested_at, provider, model,
        input_tokens, output_tokens, cache_creation_tokens, cache_read_tokens, total_tokens,
        measurement_class, confidence, session_pseudonym, source_fingerprint, adapter, adapter_version,
        local_date, origin, source_label
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    let inserted = 0;
    this.db.exec('BEGIN');
    try {
      for (const e of events) {
        const result = stmt.run(
          e.eventId, e.eventSchemaVersion, e.occurredAt, e.ingestedAt, e.provider, e.model,
          e.inputTokens, e.outputTokens, e.cacheCreationTokens, e.cacheReadTokens, e.totalTokens,
          e.measurementClass, e.confidence, e.sessionPseudonym, e.sourceFingerprint, e.adapter, e.adapterVersion,
          toLocalDate(e.occurredAt), origin, sourceLabel,
        );
        inserted += Number(result.changes) > 0 ? 1 : 0;
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return { inserted, duplicates: events.length - inserted };
  }

  /**
   * Daily per-provider rollup of MEASURED events only (origin='local_log').
   * Imported data is deliberately excluded so it can never inflate the published
   * measured totals — it is surfaced separately via importedSources().
   */
  /** Restrict all public aggregations to the explicitly enabled provider set.
   * Only canonical provider slugs can become SQL literals; an empty set matches nothing.
   * Undefined is reserved for historical internal callers requesting all local events.
   */
  private providerScope(providers?: readonly string[]): string {
    if (providers === undefined) return '';
    const allowed = [...new Set(providers)].filter(p => /^[a-z][a-z0-9_-]{0,39}$/.test(p));
    return allowed.length ? 'AND provider IN (' + allowed.map(p => "'" + p + "'").join(',') + ')' : 'AND 1=0';
  }

  modelsByProvider(providers?: readonly string[]): Array<{provider:string;model:string}> {
    return this.db.prepare(`SELECT DISTINCT provider, model FROM events WHERE origin = 'local_log' ${this.providerScope(providers)} AND model IS NOT NULL ORDER BY provider, model`).all() as Array<{provider:string;model:string}>;
  }

  dailyTotals(providers?: readonly string[]): Array<{
    date: string; provider: string; inputTokens: number; outputTokens: number;
    cacheCreationTokens: number; cacheReadTokens: number; totalTokens: number; eventCount: number;
  }> {
    return this.db
      .prepare(`
        SELECT COALESCE(local_date, substr(occurred_at, 1, 10)) AS date, provider,
               SUM(input_tokens) AS inputTokens, SUM(output_tokens) AS outputTokens,
               SUM(cache_creation_tokens) AS cacheCreationTokens, SUM(cache_read_tokens) AS cacheReadTokens,
               SUM(total_tokens) AS totalTokens, COUNT(*) AS eventCount
        FROM events WHERE origin = 'local_log' ${this.providerScope(providers)} GROUP BY date, provider ORDER BY date ASC
      `)
      .all() as never;
  }

  modelsUsed(): string[] {
    return (this.db.prepare("SELECT DISTINCT model FROM events WHERE model IS NOT NULL AND origin = 'local_log' ORDER BY model").all() as {
      model: string;
    }[]).map((r) => r.model);
  }

  eventCount(origin?: EventOrigin): number {
    if (origin) {
      return Number((this.db.prepare('SELECT COUNT(*) AS n FROM events WHERE origin = ?').get(origin) as { n: number }).n);
    }
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number }).n);
  }

  /**
   * SQL aggregates for public agent-operation telemetry.
   * session_pseudonym is used only inside SQLite (counts / timing) and is never
   * returned as a value that could be published.
   */
  telemetrySummary(providers?: readonly string[]): {
    totalEvents: number;
    eventsWithoutSession: number;
    distinctSessions: number;
    hierarchy: Array<{
      provider: string;
      events: number;
      sessions: number;
      totalTokens: number;
      models: Array<{ model: string; events: number; sessions: number; totalTokens: number }>;
    }>;
    sessionEventCounts: number[];
    medianInterEventSeconds: number | null;
  } {
    const totalEvents = Number(
      (this.db.prepare(`SELECT COUNT(*) AS n FROM events WHERE origin = 'local_log' ${this.providerScope(providers)}`).get() as { n: number }).n,
    );
    const eventsWithoutSession = Number(
      (this.db
        .prepare(
          `SELECT COUNT(*) AS n FROM events WHERE origin = 'local_log' ${this.providerScope(providers)} AND (session_pseudonym IS NULL OR session_pseudonym = '')`,
        )
        .get() as { n: number }).n,
    );
    const distinctSessions = Number(
      (this.db
        .prepare(
          `SELECT COUNT(DISTINCT session_pseudonym) AS n FROM events WHERE origin = 'local_log' ${this.providerScope(providers)} AND session_pseudonym IS NOT NULL AND session_pseudonym != ''`,
        )
        .get() as { n: number }).n,
    );

    const modelRows = this.db
      .prepare(
        `SELECT provider,
                COALESCE(NULLIF(model, ''), '(unattributed)') AS model,
                COUNT(*) AS events,
                COUNT(DISTINCT CASE WHEN session_pseudonym IS NOT NULL AND session_pseudonym != '' THEN session_pseudonym END) AS sessions,
                COALESCE(SUM(total_tokens), 0) AS totalTokens
         FROM events WHERE origin = 'local_log' ${this.providerScope(providers)}
         GROUP BY provider, model
         ORDER BY events DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const byProvider = new Map<
      string,
      {
        events: number;
        sessions: number;
        totalTokens: number;
        models: Array<{ model: string; events: number; sessions: number; totalTokens: number }>;
      }
    >();
    // Distinct sessions per provider need their own query (union of model-level
    // distinct counts would over-count sessions that used multiple models).
    const providerSessionRows = this.db
      .prepare(
        `SELECT provider,
                COUNT(DISTINCT CASE WHEN session_pseudonym IS NOT NULL AND session_pseudonym != '' THEN session_pseudonym END) AS sessions
         FROM events WHERE origin = 'local_log' ${this.providerScope(providers)}
         GROUP BY provider`,
      )
      .all() as Array<Record<string, unknown>>;
    const providerSessions = new Map(
      providerSessionRows.map((r) => [String(r.provider), Number(r.sessions) || 0]),
    );

    for (const row of modelRows) {
      const provider = String(row.provider ?? 'unknown');
      let prov = byProvider.get(provider);
      if (!prov) {
        prov = {
          events: 0,
          sessions: providerSessions.get(provider) ?? 0,
          totalTokens: 0,
          models: [],
        };
        byProvider.set(provider, prov);
      }
      const events = Number(row.events) || 0;
      const totalTokens = Number(row.totalTokens) || 0;
      prov.events += events;
      prov.totalTokens += totalTokens;
      if (prov.models.length < 24) {
        prov.models.push({
          model: String(row.model ?? '(unattributed)'),
          events,
          sessions: Number(row.sessions) || 0,
          totalTokens,
        });
      }
    }

    const hierarchy = Array.from(byProvider.entries())
      .map(([provider, prov]) => ({ provider, ...prov }))
      .sort((a, b) => b.events - a.events)
      .slice(0, 8);

    const sessionEventCounts = (
      this.db
        .prepare(
          `SELECT COUNT(*) AS n FROM events
           WHERE origin = 'local_log' ${this.providerScope(providers)} AND session_pseudonym IS NOT NULL AND session_pseudonym != ''
           GROUP BY session_pseudonym
           ORDER BY n ASC`,
        )
        .all() as Array<{ n: number }>
    ).map((r) => Number(r.n) || 0);

    // Inter-event gaps: sample a bounded set of sessions (not every event) so
    // collect stays fast on large ledgers. Full tool-call trees are out of scope.
    let medianInterEventSeconds: number | null = null;
    try {
      const sampleSessions = (
        this.db
          .prepare(
            `SELECT session_pseudonym AS s FROM events
             WHERE origin = 'local_log' ${this.providerScope(providers)} AND session_pseudonym IS NOT NULL AND session_pseudonym != ''
             GROUP BY session_pseudonym
             ORDER BY COUNT(*) DESC
             LIMIT 12`,
          )
          .all() as Array<{ s: string }>
      ).map((r) => String(r.s));
      const gaps: number[] = [];
      const timesStmt = this.db.prepare(
        `SELECT occurred_at AS t FROM events
         WHERE origin = 'local_log' ${this.providerScope(providers)} AND session_pseudonym = ?
         ORDER BY occurred_at ASC
         LIMIT 400`,
      );
      for (const s of sampleSessions) {
        const times = (timesStmt.all(s) as Array<{ t: string }>).map((r) => Date.parse(String(r.t)));
        for (let i = 1; i < times.length; i += 1) {
          const prev = times[i - 1];
          const cur = times[i];
          if (prev == null || cur == null || !Number.isFinite(prev) || !Number.isFinite(cur)) continue;
          const gapSec = Math.round((cur - prev) / 1000);
          if (gapSec >= 0 && gapSec <= 3600) gaps.push(gapSec);
        }
      }
      gaps.sort((a, b) => a - b);
      if (gaps.length) {
        medianInterEventSeconds =
          gaps.length % 2 === 1
            ? gaps[Math.floor(gaps.length / 2)]!
            : Math.round((gaps[gaps.length / 2 - 1]! + gaps[gaps.length / 2]!) / 2);
      }
    } catch {
      medianInterEventSeconds = null;
    }

    return {
      totalEvents,
      eventsWithoutSession,
      distinctSessions,
      hierarchy,
      sessionEventCounts,
      medianInterEventSeconds,
    };
  }

  /**
   * @deprecated Prefer telemetrySummary() — kept for small fixtures / tests.
   * Loads every local-log row; do not use on production ledgers.
   */
  telemetryRows(): Array<{
    provider: string;
    model: string | null;
    sessionPseudonym: string | null;
    totalTokens: number;
    occurredAt: string;
  }> {
    const rows = this.db
      .prepare(
        `SELECT provider, model, session_pseudonym AS sessionPseudonym,
                total_tokens AS totalTokens, occurred_at AS occurredAt
         FROM events WHERE origin = 'local_log'
         ORDER BY occurred_at ASC
         LIMIT 5000`,
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      provider: String(row.provider ?? 'unknown'),
      model: row.model == null || row.model === '' ? null : String(row.model),
      sessionPseudonym:
        row.sessionPseudonym == null || row.sessionPseudonym === ''
          ? null
          : String(row.sessionPseudonym),
      totalTokens: Number(row.totalTokens) || 0,
      occurredAt: String(row.occurredAt ?? ''),
    }));
  }

  /** Per-import-source rollup of imported (self-submitted) data. */
  importedSources(): ImportedSource[] {
    const rows = this.db
      .prepare(`
        SELECT source_label AS sourceLabel, adapter, measurement_class AS measurementClass, confidence,
               COUNT(*) AS events, SUM(total_tokens) AS totalTokens,
               SUM(input_tokens) AS inputTokens, SUM(output_tokens) AS outputTokens,
               MIN(COALESCE(local_date, substr(occurred_at,1,10))) AS firstDate,
               MAX(COALESCE(local_date, substr(occurred_at,1,10))) AS lastDate
        FROM events WHERE origin = 'imported' AND source_label IS NOT NULL
        GROUP BY source_label, adapter, measurement_class, confidence
        ORDER BY totalTokens DESC
      `)
      .all() as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      sourceLabel: String(row.sourceLabel),
      adapter: String(row.adapter),
      measurementClass: String(row.measurementClass),
      confidence: String(row.confidence),
      events: Number(row.events),
      totalTokens: Number(row.totalTokens),
      inputTokens: Number(row.inputTokens),
      outputTokens: Number(row.outputTokens),
      firstDate: row.firstDate ? String(row.firstDate) : null,
      lastDate: row.lastDate ? String(row.lastDate) : null,
      models: (this.db
        .prepare("SELECT DISTINCT model FROM events WHERE origin='imported' AND source_label = ? AND model IS NOT NULL ORDER BY model LIMIT 24")
        .all(String(row.sourceLabel)) as { model: string }[]).map((m) => m.model),
    }));
  }

  /** Remove one imported source (backs granular consent deletion). */
  deleteImportedSource(sourceLabel: string): number {
    const result = this.db.prepare("DELETE FROM events WHERE origin='imported' AND source_label = ?").run(sourceLabel);
    return Number(result.changes);
  }

  getCheckpoint(fingerprint: string): SourceCheckpoint | null {
    const row = this.db
      .prepare('SELECT * FROM source_checkpoints WHERE source_fingerprint = ?')
      .get(fingerprint) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      sourceFingerprint: String(row.source_fingerprint),
      adapter: String(row.adapter),
      byteOffset: Number(row.byte_offset),
      fileSize: Number(row.file_size),
      fileInode: row.file_inode === null ? null : String(row.file_inode),
      fileMtimeMs: Number(row.file_mtime_ms),
      tailDigest: row.tail_digest === null ? null : String(row.tail_digest),
      formatVersion: row.format_version === null ? null : String(row.format_version),
    };
  }

  saveCheckpoint(checkpoint: SourceCheckpoint): void {
    this.db
      .prepare(`
        INSERT INTO source_checkpoints (
          source_fingerprint, adapter, byte_offset, file_size, file_inode, file_mtime_ms,
          tail_digest, format_version, updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(source_fingerprint) DO UPDATE SET
          byte_offset=excluded.byte_offset, file_size=excluded.file_size,
          file_inode=excluded.file_inode, file_mtime_ms=excluded.file_mtime_ms,
          tail_digest=excluded.tail_digest, format_version=excluded.format_version,
          updated_at=excluded.updated_at
      `)
      .run(
        checkpoint.sourceFingerprint, checkpoint.adapter, checkpoint.byteOffset, checkpoint.fileSize,
        checkpoint.fileInode, checkpoint.fileMtimeMs, checkpoint.tailDigest, checkpoint.formatVersion,
        new Date().toISOString(),
      );
  }

  checkpointCount(): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM source_checkpoints').get() as { n: number }).n);
  }

  /** Erase all derived data — backs `npm run consent:delete`. */
  purge(): void {
    this.db.exec('DELETE FROM events; DELETE FROM source_checkpoints;');
  }

  close(): void {
    this.db.close();
  }
}
