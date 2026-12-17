import fs from "node:fs";
import { createClient, type Client } from "@libsql/client";

const g = globalThis as unknown as { __db?: Client; __dbReady?: Promise<void> };

export function db(): Client {
  if (!g.__db && !process.env.DATABASE_URL) fs.mkdirSync("data", { recursive: true });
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
    created_at TEXT NOT NULL,
    returned_at TEXT,
    overdue_notified INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS outings_device ON outings(device_id, created_at)`,
  // who = 기기 ID 또는 'admin'
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, who TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS push_who ON push_subs(who)`,
  `CREATE TABLE IF NOT EXISTS notices (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]',
    pinned INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  // mod: AI 판정 pending | ok | suspect | severe | unchecked. hidden_by: ai | reports | admin
  `CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY, device_id TEXT NOT NULL, anonymous INTEGER NOT NULL, room_no TEXT NOT NULL, name TEXT NOT NULL,
    body TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]', hidden INTEGER NOT NULL DEFAULT 0, hidden_by TEXT,
    mod TEXT NOT NULL DEFAULT 'pending', answered_at TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY, parent_type TEXT NOT NULL, parent_id TEXT NOT NULL, device_id TEXT, anonymous INTEGER NOT NULL,
    room_no TEXT, name TEXT, body TEXT NOT NULL, official INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
    hidden_by TEXT, mod TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS comments_parent ON comments(parent_type, parent_id)`,
  `CREATE TABLE IF NOT EXISTS likes (target_type TEXT NOT NULL, target_id TEXT NOT NULL, device_id TEXT NOT NULL, PRIMARY KEY (target_type, target_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS reports (target_type TEXT NOT NULL, target_id TEXT NOT NULL, device_id TEXT NOT NULL, PRIMARY KEY (target_type, target_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS complaint_msgs (
    id TEXT PRIMARY KEY, device_id TEXT NOT NULL, from_admin INTEGER NOT NULL, room_no TEXT, name TEXT,
    body TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL, read_by_admin INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS complaint_device ON complaint_msgs(device_id, created_at)`,
  // 학생 명단(CSV로 올림). 앱에 등록하지 않은 학생도 점호 명렬표에 나오게 한다
  `CREATE TABLE IF NOT EXISTS roster (room TEXT NOT NULL, name TEXT NOT NULL, grade INTEGER, PRIMARY KEY (room, name))`,
  // 점호 출석 체크. call_date = 점호한 날(한국 날짜), status: present | absent
  `CREATE TABLE IF NOT EXISTS roll_marks (
    call_date TEXT NOT NULL, room_no TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL, marked_at TEXT NOT NULL,
    PRIMARY KEY (call_date, room_no, name)
  )`,
  // 상벌점·조치 기록. kind: 상점 | 벌점 | 주의 | 경고 | 명령퇴사 (뒤 셋은 amount 0). 학생은 (호실, 이름)으로 묶는다.
  `CREATE TABLE IF NOT EXISTS point_log (
    id TEXT PRIMARY KEY, room_no TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL,
    reason TEXT NOT NULL, voided INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS point_student ON point_log(room_no, name, created_at)`,
  // 상벌점 열람 요청. 학생이 요청하면 사감이 '보여주기'(view_until까지 열림) 또는 '거절'. status: pending | shown | declined
  `CREATE TABLE IF NOT EXISTS point_requests (
    id TEXT PRIMARY KEY, device_id TEXT NOT NULL, room_no TEXT NOT NULL, name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, decided_at TEXT, view_until TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS point_req_device ON point_requests(device_id, created_at)`,

  `CREATE TABLE IF NOT EXISTS login_fails (key TEXT PRIMARY KEY, count INTEGER NOT NULL, first_at TEXT NOT NULL)`,
];

export async function applySchema(c: Client): Promise<void> {
  if (SCHEMA.length) await c.batch(SCHEMA, "write");
  // 예전 DB에는 복귀 확인 칸이 없다: 칸을 더하고, 이미 있던 신청은 돌아온 것으로 보고 알림도 보낸 것으로 친다
  const cols = await c.execute("PRAGMA table_info(outings)");
  if (!cols.rows.some((r) => r.name === "returned_at")) {
    await c.batch(
      [
        "ALTER TABLE outings ADD COLUMN returned_at TEXT",
        "ALTER TABLE outings ADD COLUMN overdue_notified INTEGER NOT NULL DEFAULT 0",
        "UPDATE outings SET returned_at = created_at, overdue_notified = 1",
      ],
      "write",
    );
  }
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
