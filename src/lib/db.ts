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
  `CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY,
    room TEXT NOT NULL,
    seat TEXT,
    op_day TEXT NOT NULL,
    slot_id TEXT NOT NULL,
    start_min INTEGER NOT NULL,
    end_min INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    room_no TEXT NOT NULL,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    reject_reason TEXT,
    created_at TEXT NOT NULL
  )`,
  // 같은 자리·같은 시간대는 한 명만 (06:50 동시 예약을 DB가 막는다)
  `CREATE UNIQUE INDEX IF NOT EXISTS res_seat ON reservations(room, seat, op_day, slot_id) WHERE status = 'active' AND seat IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS res_device ON reservations(device_id, op_day)`,
  `CREATE TABLE IF NOT EXISTS outings (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL,
    room_no TEXT NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    reason TEXT NOT NULL,
    leave_at TEXT NOT NULL,
    return_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'accepted',
    reject_reason TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS outings_device ON outings(device_id, created_at)`,
  // who = 기기 ID 또는 'admin'
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, who TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS push_who ON push_subs(who)`,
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
