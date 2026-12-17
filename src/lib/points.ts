import crypto from "node:crypto";
import type { Client } from "@libsql/client";
import { MAX_POINT, POINT_STAGES, POINT_VIEW_MINUTES } from "@/config";

export const POINT_KINDS = ["상점", "벌점"] as const;
export const ACTION_KINDS = ["주의", "경고", "명령퇴사"] as const;
export type PointKind = (typeof POINT_KINDS)[number] | (typeof ACTION_KINDS)[number];

export type PointEntry = { id: string; kind: PointKind; amount: number; reason: string; voided: boolean; createdAt: string };
export type Summary = { merit: number; demerit: number; current: number; stage: string | null; actions: PointEntry[]; entries: PointEntry[] };
export type Student = { roomNo: string; name: string; deviceId: string; merit: number; demerit: number; current: number; stage: string | null; lastAction: PointKind | null };

const isPoint = (k: string): k is (typeof POINT_KINDS)[number] => (POINT_KINDS as readonly string[]).includes(k);
const isAction = (k: string): k is (typeof ACTION_KINDS)[number] => (ACTION_KINDS as readonly string[]).includes(k);

/** 현재 벌점 = 벌점 - 상점 (0 밑으로는 안 내려간다) */
export const currentDemerit = (merit: number, demerit: number) => Math.max(0, demerit - merit);

/** 현재 벌점이 넘은 가장 높은 단계 이름. 없으면 null */
export function stageOf(current: number): string | null {
  let hit: string | null = null;
  for (const s of [...POINT_STAGES].sort((a, b) => a.at - b.at)) if (current >= s.at) hit = s.label;
  return hit;
}

/** 사감 전용. 등록된 학생(호실·이름이 기기에 묶인 학생)에게만 줄 수 있다. 알림 보낼 기기를 돌려준다 */
export async function giveEntry(
  c: Client,
  i: { roomNo: string; name: string; kind: string; amount: number; reason: string; now: Date },
): Promise<{ ok: true; id: string; deviceId: string } | { ok: false; reason: "invalid" | "unknown_student" }> {
  const reason = i.reason.trim();
  const isP = isPoint(i.kind);
  if (!isP && !isAction(i.kind)) return { ok: false, reason: "invalid" };
  if (!reason || reason.length > 200) return { ok: false, reason: "invalid" };
  if (isP && (!Number.isInteger(i.amount) || i.amount < 1 || i.amount > MAX_POINT)) return { ok: false, reason: "invalid" };
  const d = await c.execute({ sql: "SELECT id FROM devices WHERE room = ? AND name = ?", args: [i.roomNo, i.name] });
  if (!d.rows.length) return { ok: false, reason: "unknown_student" };
  const id = crypto.randomUUID();
  await c.execute({
    sql: "INSERT INTO point_log (id, room_no, name, kind, amount, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [id, i.roomNo, i.name, i.kind, isP ? i.amount : 0, reason, i.now.toISOString()],
  });
  return { ok: true, id, deviceId: String(d.rows[0].id) };
}

/** 잘못 준 기록 취소(지우지 않고 취소 표시를 남긴다). 취소된 기록은 합계에서 빠진다 */
export async function voidEntry(c: Client, id: string): Promise<boolean> {
  const r = await c.execute({ sql: "UPDATE point_log SET voided = 1 WHERE id = ? AND voided = 0", args: [id] });
  return r.rowsAffected > 0;
}

const toEntry = (x: Record<string, unknown>): PointEntry => ({
  id: String(x.id), kind: String(x.kind) as PointKind, amount: Number(x.amount), reason: String(x.reason),
  voided: Number(x.voided) === 1, createdAt: String(x.created_at),
});

/** 한 학생의 합계와 기록(최신순). 학생 화면과 사감 화면이 같이 쓴다 */
export async function summary(c: Client, roomNo: string, name: string): Promise<Summary> {
  const r = await c.execute({
    sql: "SELECT * FROM point_log WHERE room_no = ? AND name = ? ORDER BY created_at DESC, id LIMIT 200",
    args: [roomNo, name],
  });
  const entries = r.rows.map(toEntry);
  const live = entries.filter((e) => !e.voided);
  const merit = live.filter((e) => e.kind === "상점").reduce((n, e) => n + e.amount, 0);
  const demerit = live.filter((e) => e.kind === "벌점").reduce((n, e) => n + e.amount, 0);
  const current = currentDemerit(merit, demerit);
  return { merit, demerit, current, stage: stageOf(current), actions: live.filter((e) => isAction(e.kind)), entries };
}

/** 사감 화면: 등록된 모든 학생의 합계. q가 있으면 이름·호실로 거른다. 현재 벌점 높은 순 → 호실 순 */
export async function ledger(c: Client, q = ""): Promise<Student[]> {
  q = q.trim();
  const r = await c.execute({
    sql: `SELECT d.id AS device_id, d.room AS room_no, d.name AS name,
            COALESCE(SUM(CASE WHEN p.kind = '상점' AND p.voided = 0 THEN p.amount END), 0) AS merit,
            COALESCE(SUM(CASE WHEN p.kind = '벌점' AND p.voided = 0 THEN p.amount END), 0) AS demerit,
            (SELECT kind FROM point_log a WHERE a.room_no = d.room AND a.name = d.name AND a.voided = 0 AND a.kind IN ('주의','경고','명령퇴사')
              ORDER BY a.created_at DESC LIMIT 1) AS last_action
          FROM devices d LEFT JOIN point_log p ON p.room_no = d.room AND p.name = d.name
          WHERE d.room IS NOT NULL ${q ? "AND (d.name LIKE ? OR d.room = ?)" : ""}
          GROUP BY d.id`,
    args: q ? [`%${q}%`, q] : [],
  });
  const list = r.rows.map((x): Student => {
    const merit = Number(x.merit), demerit = Number(x.demerit), current = currentDemerit(merit, demerit);
    return {
      roomNo: String(x.room_no), name: String(x.name), deviceId: String(x.device_id), merit, demerit, current,
      stage: stageOf(current), lastAction: x.last_action ? (String(x.last_action) as PointKind) : null,
    };
  });
  return list.sort((a, b) => b.current - a.current || a.roomNo.localeCompare(b.roomNo) || a.name.localeCompare(b.name, "ko"));
}

/* ---------- 열람 요청: 학생은 요청해야만 볼 수 있고, 사감이 열어 주면 잠깐만 열린다 ---------- */

export type ViewRequest = { id: string; roomNo: string; name: string; status: "pending" | "shown" | "declined"; createdAt: string; viewUntil: string | null };

const toReq = (x: Record<string, unknown>): ViewRequest => ({
  id: String(x.id), roomNo: String(x.room_no), name: String(x.name), status: String(x.status) as ViewRequest["status"],
  createdAt: String(x.created_at), viewUntil: x.view_until ? String(x.view_until) : null,
});

/** 학생: 보고 싶다고 요청. 이미 기다리는 요청이 있으면 새로 만들지 않는다 */
export async function requestView(
  c: Client, i: { deviceId: string; roomNo: string; name: string; now: Date },
): Promise<{ ok: true; id: string } | { ok: false; reason: "already_pending" }> {
  const p = await c.execute({ sql: "SELECT id FROM point_requests WHERE device_id = ? AND status = 'pending'", args: [i.deviceId] });
  if (p.rows.length) return { ok: false, reason: "already_pending" };
  const id = crypto.randomUUID();
  await c.execute({
    sql: "INSERT INTO point_requests (id, device_id, room_no, name, created_at) VALUES (?, ?, ?, ?, ?)",
    args: [id, i.deviceId, i.roomNo, i.name, i.now.toISOString()],
  });
  return { ok: true, id };
}

/** 사감: 요청을 열어 준다(보여주기) 또는 거절. 기다리는 요청만 처리된다. 학생 기기 ID를 돌려준다(알림용) */
export async function decideView(c: Client, id: string, show: boolean, now: Date): Promise<{ deviceId: string } | null> {
  const until = show ? new Date(now.getTime() + POINT_VIEW_MINUTES * 60_000).toISOString() : null;
  const r = await c.execute({
    sql: "UPDATE point_requests SET status = ?, decided_at = ?, view_until = ? WHERE id = ? AND status = 'pending' RETURNING device_id",
    args: [show ? "shown" : "declined", now.toISOString(), until, id],
  });
  return r.rows.length ? { deviceId: String(r.rows[0].device_id) } : null;
}

/** 사감: 기다리는 요청(오래된 순) */
export async function pendingRequests(c: Client): Promise<ViewRequest[]> {
  const r = await c.execute("SELECT * FROM point_requests WHERE status = 'pending' ORDER BY created_at");
  return r.rows.map(toReq);
}

/** 학생: 가장 최근 요청 하나. 열린 시간이 지났으면 expired 로 알려 준다 */
export async function myLatestRequest(c: Client, deviceId: string, now: Date): Promise<(ViewRequest & { open: boolean }) | null> {
  const r = await c.execute({ sql: "SELECT * FROM point_requests WHERE device_id = ? ORDER BY created_at DESC LIMIT 1", args: [deviceId] });
  if (!r.rows.length) return null;
  const q = toReq(r.rows[0]);
  return { ...q, open: q.status === "shown" && !!q.viewUntil && new Date(q.viewUntil) > now };
}
