import type { Client } from "@libsql/client";

export type Away = { name: string; kind: string; reason: string; returnAt: string };
export type RollRoom = { room: string; present: string[]; away: Away[] };
export type RollCall = { at: string; rooms: RollRoom[]; presentCount: number; awayCount: number };

/** 점호 명렬표: 앱에 호실·이름을 등록한 학생 중, `at`(한국 시간 YYYY-MM-DDTHH:mm)에 외출·외박 중인 학생을 뺀다.
 *  접수된(accepted) 신청만 센다. 거절·취소는 그대로 명단에 남는다. 나감 시각 ≤ at < 돌아옴 시각 */
export async function rollCall(c: Client, at: string): Promise<RollCall> {
  const [people, outs] = await Promise.all([
    c.execute("SELECT room, name FROM devices WHERE room IS NOT NULL ORDER BY room, name"),
    c.execute({
      sql: "SELECT room_no, name, kind, reason, return_at FROM outings WHERE status = 'accepted' AND leave_at <= ? AND return_at > ? ORDER BY return_at",
      args: [at, at],
    }),
  ]);
  const away = new Map<string, Away>();
  for (const o of outs.rows) {
    const key = `${o.room_no}|${o.name}`;
    if (!away.has(key)) away.set(key, { name: String(o.name), kind: String(o.kind), reason: String(o.reason), returnAt: String(o.return_at) });
  }
  const rooms = new Map<string, RollRoom>();
  let presentCount = 0;
  for (const p of people.rows) {
    const room = String(p.room), name = String(p.name);
    const r = rooms.get(room) ?? { room, present: [], away: [] };
    const a = away.get(`${room}|${name}`);
    if (a) r.away.push(a);
    else { r.present.push(name); presentCount++; }
    rooms.set(room, r);
  }
  return { at, rooms: [...rooms.values()], presentCount, awayCount: away.size };
}
