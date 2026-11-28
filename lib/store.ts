import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createSeedDb } from "./seed";
import type { Db } from "./types";

/**
 * Tiny JSON-file database. Fine for a single-user prototype:
 * - every access is serialised through one in-process queue, so concurrent
 *   requests can't interleave a read-modify-write;
 * - writes go to a temp file first and are then renamed over the real file,
 *   so a crash mid-write never leaves a half-written database.
 */

function dbPath(): string {
  if (process.env.COY_DB_PATH) return process.env.COY_DB_PATH;
  // Serverless hosts (e.g. Vercel) have a read-only project folder; only the temp dir is writable.
  // Data there lasts only while the instance stays warm, so use a real database for production.
  if (process.env.VERCEL) return path.join(os.tmpdir(), "coy-db.json");
  return path.join(process.cwd(), "data", "db.json");
}

let queue: Promise<unknown> = Promise.resolve();

function serialised<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function load(): Promise<Db> {
  try {
    return JSON.parse(await fs.readFile(dbPath(), "utf8")) as Db;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    const db = createSeedDb();
    await save(db);
    return db;
  }
}

async function save(db: Db): Promise<void> {
  const file = dbPath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Read-only access. */
export function readDb<T>(fn: (db: Db) => T): Promise<T> {
  return serialised(async () => fn(await load()));
}

/** Read-modify-write. The database is saved only if `fn` returns without throwing. */
export function updateDb<T>(fn: (db: Db) => T): Promise<T> {
  return serialised(async () => {
    const db = await load();
    const result = fn(db);
    await save(db);
    return result;
  });
}

/** Restore the seed data (used by the demo "Reset" button and tests). */
export function resetDb(): Promise<void> {
  return serialised(() => save(createSeedDb()));
}
