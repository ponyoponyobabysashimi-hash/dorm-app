import { createClient, type Client } from "@libsql/client";

const g = globalThis as unknown as { __db?: Client; __dbReady?: Promise<void> };

export function db(): Client {
  if (!g.__db) g.__db = createClient({ url: process.env.DATABASE_URL || "file:data/dorm.db" });
  return g.__db;
}

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    code_version INTEGER NOT NULL,
    room TEXT,
    name TEXT,
    created_at TEXT NOT NULL,
    last_seen_at TEXT
  )`,
  // (호실, 이름) 쌍은 한 기기에만. 호실이 다른 동명이인은 괜찮다.
  `CREATE UNIQUE INDEX IF NOT EXISTS devices_room_name ON devices(room, name) WHERE room IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS login_fails (key TEXT PRIMARY KEY, count INTEGER NOT NULL, first_at TEXT NOT NULL)`,
];

export async function applySchema(c: Client): Promise<void> {
  if (SCHEMA.length) await c.batch(SCHEMA, "write");
}

export async function ready(): Promise<Client> {
  if (!g.__dbReady) {
    g.__dbReady = applySchema(db()).catch((e) => {
      g.__dbReady = undefined;
      throw e;
    });
  }
  await g.__dbReady;
  return db();
}
