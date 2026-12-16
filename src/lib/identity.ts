import type { Client } from "@libsql/client";

export type Identity = { room: string; name: string };

export const ROOM = /^[1-6]\d{2}$/; // 1~6층, 2인실
export const NAME = /^[가-힣a-zA-Z ]{1,10}$/;

export async function getIdentity(c: Client, deviceId: string): Promise<Identity | null> {
  const r = await c.execute({ sql: "SELECT room, name FROM devices WHERE id = ? AND room IS NOT NULL", args: [deviceId] });
  return r.rows.length ? { room: String(r.rows[0].room), name: String(r.rows[0].name) } : null;
}

/** 처음 한 번만 묶인다. 같은 (호실, 이름)이 다른 기기에 있으면 taken. */
export async function bindIdentity(c: Client, deviceId: string, room: string, name: string): Promise<"ok" | "invalid" | "taken" | "already_bound"> {
  room = room.trim();
  name = name.trim().replace(/\s+/g, " ");
  if (!ROOM.test(room) || !NAME.test(name)) return "invalid";
  if (await getIdentity(c, deviceId)) return "already_bound";
  try {
    const r = await c.execute({ sql: "UPDATE devices SET room = ?, name = ? WHERE id = ? AND room IS NULL", args: [room, name, deviceId] });
    return r.rowsAffected ? "ok" : "already_bound";
  } catch (e) {
    if (String(e).includes("UNIQUE")) return "taken";
    throw e;
  }
}

/** 사감 전용: 휴대폰 교체, 오타, 호실 이동, 사칭 때 푼다 */
export async function unbindIdentity(c: Client, deviceId: string): Promise<void> {
  await c.execute({ sql: "UPDATE devices SET room = NULL, name = NULL WHERE id = ?", args: [deviceId] });
}

export async function findDevicesByName(c: Client, q: string): Promise<{ deviceId: string; room: string; name: string }[]> {
  const r = await c.execute({
    sql: "SELECT id, room, name FROM devices WHERE room IS NOT NULL AND (name LIKE ? OR room = ?) ORDER BY room, name LIMIT 50",
    args: [`%${q.trim()}%`, q.trim()],
  });
  return r.rows.map((x) => ({ deviceId: String(x.id), room: String(x.room), name: String(x.name) }));
}
