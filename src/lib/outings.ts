import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { getIdentity } from "./identity";
import { kstLocal, kstParts, weekStart } from "./time";

export type OutingKind = "외출" | "외박";
export type Outing = {
  id: string; deviceId: string; roomNo: string; name: string; kind: OutingKind; reason: string;
  leaveAt: string; returnAt: string; status: "accepted" | "rejected" | "cancelled"; rejectReason: string | null; createdAt: string;
};

const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/; // 한국 시간 YYYY-MM-DDTHH:mm
/** 꼴뿐 아니라 달력에 있는 날짜·시각인지(2월 30일, 25시 같은 것 거부) */
const realLocal = (v: string) => LOCAL.test(v) && new Date(`${v}:00Z`).toISOString().slice(0, 16) === v;

export async function createOuting(
  c: Client,
  i: { deviceId: string; kind: OutingKind; reason: string; leaveAt: string; returnAt: string; now: Date },
): Promise<{ ok: true; id: string } | { ok: false; reason: "no_identity" | "invalid" | "not_today" }> {
  const reason = i.reason.trim();
  if (!["외출", "외박"].includes(i.kind) || !reason || reason.length > 200) return { ok: false, reason: "invalid" };
  if (!realLocal(i.leaveAt) || !realLocal(i.returnAt) || i.returnAt <= i.leaveAt) return { ok: false, reason: "invalid" };
  // 당일 신청만: 나가는 날이 신청하는 날(한국 날짜)과 같아야 한다
  if (i.leaveAt.slice(0, 10) !== kstParts(i.now).ymd) return { ok: false, reason: "not_today" };
  const who = await getIdentity(c, i.deviceId);
  if (!who) return { ok: false, reason: "no_identity" };
  const id = crypto.randomUUID();
  await c.execute({
    sql: "INSERT INTO outings (id, device_id, room_no, name, kind, reason, leave_at, return_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    args: [id, i.deviceId, who.room, who.name, i.kind, reason, i.leaveAt, i.returnAt, i.now.toISOString()],
  });
  return { ok: true, id };
}

export async function cancelOuting(c: Client, deviceId: string, id: string): Promise<boolean> {
  const r = await c.execute({
    sql: "UPDATE outings SET status = 'cancelled' WHERE id = ? AND device_id = ? AND status = 'accepted'",
    args: [id, deviceId],
  });
  return r.rowsAffected > 0;
}

/** 사감 전용. 사유 필수. 알림 보낼 기기를 돌려준다. */
export async function rejectOuting(c: Client, id: string, reason: string): Promise<{ deviceId: string } | null> {
  reason = reason.trim();
  if (!reason) return null;
  const r = await c.execute({
    sql: "UPDATE outings SET status = 'rejected', reject_reason = ? WHERE id = ? AND status = 'accepted' RETURNING device_id",
    args: [reason.slice(0, 200), id],
  });
  return r.rows.length ? { deviceId: String(r.rows[0].device_id) } : null;
}

const toOuting = (x: Row): Outing => ({
  id: String(x.id), deviceId: String(x.device_id), roomNo: String(x.room_no), name: String(x.name), kind: x.kind as OutingKind,
  reason: String(x.reason), leaveAt: String(x.leave_at), returnAt: String(x.return_at), status: x.status as Outing["status"],
  rejectReason: x.reject_reason === null ? null : String(x.reject_reason), createdAt: String(x.created_at),
});

export async function myOutings(c: Client, deviceId: string): Promise<Outing[]> {
  const r = await c.execute({
    sql: "SELECT * FROM outings WHERE device_id = ? AND status != 'cancelled' ORDER BY created_at DESC LIMIT 50",
    args: [deviceId],
  });
  return r.rows.map(toOuting);
}

/** 사감 목록: [from, to] 날짜와 기간이 겹치는 신청(취소 제외), 최신순. weekCount = 같은 호실·이름의 이번 주(now 기준) 신청 수 */
export async function adminOutings(c: Client, from: string, to: string, now: Date): Promise<(Outing & { weekCount: number })[]> {
  const since = new Date(`${weekStart(now)}T00:00:00+09:00`).toISOString();
  const r = await c.execute({
    sql: `SELECT o.*, (SELECT COUNT(*) FROM outings w WHERE w.room_no = o.room_no AND w.name = o.name AND w.status != 'cancelled' AND w.created_at >= ?) AS week_count
          FROM outings o WHERE o.status != 'cancelled' AND o.leave_at <= ? AND o.return_at >= ? ORDER BY o.created_at DESC`,
    args: [since, `${to}T23:59`, `${from}T00:00`],
  });
  return r.rows.map((x) => ({ ...toOuting(x), weekCount: Number(x.week_count) }));
}

/** 사감 전용: 학생이 돌아온 것을 확인. 접수된 신청에서 처음 한 번만 */
export async function confirmReturn(c: Client, id: string, now: Date): Promise<boolean> {
  const r = await c.execute({
    sql: "UPDATE outings SET returned_at = ? WHERE id = ? AND status = 'accepted' AND returned_at IS NULL",
    args: [now.toISOString(), id],
  });
  return r.rowsAffected > 0;
}

/** 돌아올 시간(`nowLocal`, 한국 시간 YYYY-MM-DDTHH:mm)이 지났는데 복귀 확인이 안 된 접수 신청. 오래 지난 것부터 */
export async function overdueOutings(c: Client, nowLocal: string): Promise<Outing[]> {
  const r = await c.execute({
    sql: "SELECT * FROM outings WHERE status = 'accepted' AND returned_at IS NULL AND return_at <= ? ORDER BY return_at",
    args: [nowLocal],
  });
  return r.rows.map(toOuting);
}

/** 알림을 아직 안 보낸 미복귀 신청을 찾아 "보냄"으로 표시하고 돌려준다(두 번 알리지 않는다). grace분 기다린 뒤부터 센다 */
export async function claimOverdue(c: Client, now: Date, graceMin: number): Promise<Outing[]> {
  const limit = kstLocal(new Date(now.getTime() - graceMin * 60_000));
  const r = await c.execute({
    sql: `UPDATE outings SET overdue_notified = 1
          WHERE status = 'accepted' AND returned_at IS NULL AND overdue_notified = 0 AND return_at <= ?
          RETURNING *`,
    args: [limit],
  });
  return r.rows.map(toOuting);
}
