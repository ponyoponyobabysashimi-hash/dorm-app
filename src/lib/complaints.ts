import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { getIdentity } from "./identity";

export type Msg = { id: string; fromAdmin: boolean; body: string; photos: string[]; createdAt: string };
const toMsg = (x: Row): Msg => ({
  id: String(x.id), fromAdmin: !!x.from_admin, body: String(x.body), photos: JSON.parse(String(x.photos)), createdAt: String(x.created_at),
});

/** 사감선생님만 보는 1:1 민원. 이름 필수. AI 검사 안 함. */
export async function sendComplaint(
  c: Client, i: { deviceId: string; body: string; photos: string[]; now?: Date },
): Promise<{ ok: true } | { ok: false; reason: "no_identity" | "invalid" }> {
  if (!i.body.trim() || i.body.length > 2000 || i.photos.length > 4) return { ok: false, reason: "invalid" };
  const who = await getIdentity(c, i.deviceId);
  if (!who) return { ok: false, reason: "no_identity" };
  await c.execute({
    sql: "INSERT INTO complaint_msgs (id, device_id, from_admin, room_no, name, body, photos, created_at) VALUES (?, ?, 0, ?, ?, ?, ?, ?)",
    args: [crypto.randomUUID(), i.deviceId, who.room, who.name, i.body.trim(), JSON.stringify(i.photos), (i.now ?? new Date()).toISOString()],
  });
  return { ok: true };
}

export async function myThread(c: Client, deviceId: string): Promise<Msg[]> {
  const r = await c.execute({ sql: "SELECT * FROM complaint_msgs WHERE device_id = ? ORDER BY created_at, rowid", args: [deviceId] });
  return r.rows.map(toMsg);
}

export type ThreadSummary = { deviceId: string; roomNo: string; name: string; lastBody: string; lastAt: string; unread: number };

export async function adminThreads(c: Client): Promise<ThreadSummary[]> {
  const r = await c.execute(`
    SELECT device_id,
      (SELECT room_no FROM complaint_msgs s WHERE s.device_id = m.device_id AND from_admin = 0 ORDER BY created_at DESC LIMIT 1) AS room_no,
      (SELECT name FROM complaint_msgs s WHERE s.device_id = m.device_id AND from_admin = 0 ORDER BY created_at DESC LIMIT 1) AS name,
      (SELECT body FROM complaint_msgs s WHERE s.device_id = m.device_id ORDER BY created_at DESC, rowid DESC LIMIT 1) AS last_body,
      MAX(created_at) AS last_at,
      SUM(CASE WHEN from_admin = 0 AND read_by_admin = 0 THEN 1 ELSE 0 END) AS unread
    FROM complaint_msgs m GROUP BY device_id ORDER BY last_at DESC`);
  return r.rows.map((x) => ({
    deviceId: String(x.device_id), roomNo: String(x.room_no), name: String(x.name), lastBody: String(x.last_body),
    lastAt: String(x.last_at), unread: Number(x.unread),
  }));
}

/** 사감이 대화를 열면 읽음 처리 */
export async function adminThread(c: Client, deviceId: string): Promise<Msg[]> {
  await c.execute({ sql: "UPDATE complaint_msgs SET read_by_admin = 1 WHERE device_id = ? AND from_admin = 0", args: [deviceId] });
  return myThread(c, deviceId);
}

export async function adminReply(c: Client, deviceId: string, body: string): Promise<void> {
  if (!body.trim()) throw new Error("빈 답장");
  await c.execute({
    sql: "INSERT INTO complaint_msgs (id, device_id, from_admin, body, created_at, read_by_admin) VALUES (?, ?, 1, ?, ?, 1)",
    args: [crypto.randomUUID(), deviceId, body.trim().slice(0, 2000), new Date().toISOString()],
  });
}
