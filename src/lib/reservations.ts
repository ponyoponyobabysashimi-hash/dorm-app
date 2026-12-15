import crypto from "node:crypto";
import type { Client } from "@libsql/client";
import { getIdentity } from "./identity";
import { ROOMS, type RoomId } from "./rooms";
import { getSetting, type Slot } from "./settings";
import { bookingOpen, kstParts, OPEN_MIN, opDay } from "./time";

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** 운영일 기준 분. 06:50 이전 시각은 자정 넘은 것으로 보고 +1440 */
export function slotMinutes(s: Pick<Slot, "start" | "end">): [number, number] {
  const shift = (m: number) => (m < OPEN_MIN ? m + 1440 : m);
  return [shift(toMin(s.start)), shift(toMin(s.end))];
}

/** 지금 시각을 운영일 기준 분으로 */
export const nowMinutes = (now: Date) => {
  const m = kstParts(now).minutes;
  return m < OPEN_MIN ? m + 1440 : m;
};

export type ReserveInput = { deviceId: string; room: RoomId; seat: string | null; slotId: string; now: Date };
export type ReserveResult =
  | { ok: true; id: string }
  | { ok: false; reason: "closed" | "no_identity" | "bad_seat" | "bad_slot" | "taken" | "overlap" | "full" };

export async function reserve(c: Client, i: ReserveInput): Promise<ReserveResult> {
  if (!bookingOpen(i.now)) return { ok: false, reason: "closed" };
  const who = await getIdentity(c, i.deviceId);
  if (!who) return { ok: false, reason: "no_identity" };
  const seats = ROOMS[i.room].seats;
  if (seats ? !seats.some((s) => s.id === i.seat) : i.seat !== null) return { ok: false, reason: "bad_seat" };
  const slot = (await getSetting(c, "slots"))[i.room].find((s) => s.id === i.slotId);
  if (!slot) return { ok: false, reason: "bad_slot" };
  const [start, end] = slotMinutes(slot);
  if (end <= nowMinutes(i.now)) return { ok: false, reason: "closed" }; // 이미 끝난 시간대
  const day = opDay(i.now);
  const cap = i.room === "gym" ? await getSetting(c, "gym_capacity") : 0;
  const id = crypto.randomUUID();
  // 겹침·자리·정원 검사와 삽입을 한 문장으로 해서 동시에 눌러도 어긋나지 않게 한다.
  // 자리·정원은 시간대 id가 아니라 실제 시각(분)으로 본다: 사감이 시간대를 고쳐도 같은 시간 같은 자리는 한 명.
  try {
    const r = await c.execute({
      sql: `INSERT INTO reservations (id, room, seat, op_day, slot_id, start_min, end_min, device_id, room_no, name, created_at)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            WHERE NOT EXISTS (SELECT 1 FROM reservations WHERE device_id = ? AND op_day = ? AND status = 'active' AND start_min < ? AND end_min > ?)
              AND NOT EXISTS (SELECT 1 FROM reservations WHERE room = ? AND seat = ? AND op_day = ? AND status = 'active' AND start_min < ? AND end_min > ?)
              AND (? = 0 OR (SELECT COUNT(*) FROM reservations WHERE room = ? AND op_day = ? AND status = 'active' AND start_min < ? AND end_min > ?) < ?)`,
      args: [
        id, i.room, i.seat, day, i.slotId, start, end, i.deviceId, who.room, who.name, i.now.toISOString(),
        i.deviceId, day, end, start,
        i.room, i.seat, day, end, start,
        cap, i.room, day, end, start, cap,
      ],
    });
    if (r.rowsAffected) return { ok: true, id };
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { ok: false, reason: "taken" };
    throw e;
  }
  if (i.seat !== null) {
    const t = await c.execute({
      sql: "SELECT 1 FROM reservations WHERE room = ? AND seat = ? AND op_day = ? AND status = 'active' AND start_min < ? AND end_min > ?",
      args: [i.room, i.seat, day, end, start],
    });
    if (t.rows.length) return { ok: false, reason: "taken" };
  }
  const o = await c.execute({
    sql: "SELECT 1 FROM reservations WHERE device_id = ? AND op_day = ? AND status = 'active' AND start_min < ? AND end_min > ?",
    args: [i.deviceId, day, end, start],
  });
  return { ok: false, reason: o.rows.length ? "overlap" : "full" };
}

export async function cancelReservation(c: Client, deviceId: string, id: string): Promise<boolean> {
  const r = await c.execute({
    sql: "UPDATE reservations SET status = 'cancelled' WHERE id = ? AND device_id = ? AND status = 'active'",
    args: [id, deviceId],
  });
  return r.rowsAffected > 0;
}

/** 사감 전용. 사유 필수. 자리는 바로 빈다. 알림 보낼 기기를 돌려준다. */
export async function rejectReservation(c: Client, id: string, reason: string): Promise<{ deviceId: string } | null> {
  reason = reason.trim();
  if (!reason) return null;
  const r = await c.execute({
    sql: "UPDATE reservations SET status = 'rejected', reject_reason = ? WHERE id = ? AND status = 'active' RETURNING device_id",
    args: [reason.slice(0, 200), id],
  });
  return r.rows.length ? { deviceId: String(r.rows[0].device_id) } : null;
}

export type BoardItem = { id: string; slotId: string; seat: string | null; roomNo: string; name: string; mine: boolean; startMin: number; endMin: number };

export async function roomBoard(c: Client, room: RoomId, day: string, viewer?: string): Promise<BoardItem[]> {
  const r = await c.execute({
    sql: "SELECT id, slot_id, seat, room_no, name, device_id, start_min, end_min FROM reservations WHERE room = ? AND op_day = ? AND status = 'active' ORDER BY start_min, created_at",
    args: [room, day],
  });
  return r.rows.map((x) => ({
    id: String(x.id), slotId: String(x.slot_id), seat: x.seat === null ? null : String(x.seat),
    roomNo: String(x.room_no), name: String(x.name), mine: x.device_id === viewer,
    startMin: Number(x.start_min), endMin: Number(x.end_min),
  }));
}

export type MyReservation = { id: string; room: RoomId; seat: string | null; slotId: string; status: string; rejectReason: string | null };

export async function myReservations(c: Client, deviceId: string, day: string): Promise<MyReservation[]> {
  const r = await c.execute({
    sql: "SELECT id, room, seat, slot_id, status, reject_reason FROM reservations WHERE device_id = ? AND op_day = ? AND status != 'cancelled' ORDER BY start_min",
    args: [deviceId, day],
  });
  return r.rows.map((x) => ({
    id: String(x.id), room: x.room as RoomId, seat: x.seat === null ? null : String(x.seat), slotId: String(x.slot_id),
    status: String(x.status), rejectReason: x.reject_reason === null ? null : String(x.reject_reason),
  }));
}
