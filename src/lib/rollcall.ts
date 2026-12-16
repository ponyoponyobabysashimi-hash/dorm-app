import type { Client } from "@libsql/client";

export type Away = { name: string; kind: string; reason: string; returnAt: string };
export type RollRoom = { room: string; present: string[]; away: Away[] };
export type RollCall = { at: string; rooms: RollRoom[]; presentCount: number; awayCount: number };

/** 점호 대상 전체 = 명단(CSV)에 있는 학생 + 앱에 호실·이름을 등록한 학생 */
const PEOPLE_SQL = "SELECT room, name FROM roster UNION SELECT room, name FROM devices WHERE room IS NOT NULL ORDER BY room, name";

/** 점호 명렬표: 명단·앱 등록 학생 중, `at`(한국 시간 YYYY-MM-DDTHH:mm)에 외출·외박 중인 학생을 뺀다.
 *  접수된(accepted) 신청만 센다. 거절·취소는 그대로 명단에 남는다. 나감 시각 ≤ at < 돌아옴 시각 */
export async function rollCall(c: Client, at: string): Promise<RollCall> {
  const [people, outs] = await Promise.all([
    c.execute(PEOPLE_SQL),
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

export type Mark = "present" | "absent";

/** 그날(한국 날짜) 점호 체크: "호실|이름" → 출석/결석 */
export async function marksFor(c: Client, date: string): Promise<Record<string, Mark>> {
  const r = await c.execute({ sql: "SELECT room_no, name, status FROM roll_marks WHERE call_date = ?", args: [date] });
  return Object.fromEntries(r.rows.map((x) => [`${x.room_no}|${x.name}`, String(x.status) as Mark]));
}

/** 출석·결석 체크(status가 null이면 체크 지움). 명단에 없는 학생이면 false */
export async function setMark(c: Client, date: string, room: string, name: string, status: Mark | null, now: Date): Promise<boolean> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (status !== null && status !== "present" && status !== "absent")) return false;
  const known = (await c.execute(PEOPLE_SQL)).rows.some((p) => String(p.room) === room && String(p.name) === name);
  if (!known) return false;
  if (status === null) await c.execute({ sql: "DELETE FROM roll_marks WHERE call_date = ? AND room_no = ? AND name = ?", args: [date, room, name] });
  else {
    await c.execute({
      sql: `INSERT INTO roll_marks (call_date, room_no, name, status, marked_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(call_date, room_no, name) DO UPDATE SET status = excluded.status, marked_at = excluded.marked_at`,
      args: [date, room, name, status, now.toISOString()],
    });
  }
  return true;
}

/** 아직 체크 안 한 점호 대상 모두를 출석으로. 바꾼 사람 수를 돌려준다(이미 체크한 결석은 그대로) */
export async function markAllPresent(c: Client, at: string, now: Date): Promise<number> {
  const date = at.slice(0, 10);
  const [call, done] = await Promise.all([rollCall(c, at), marksFor(c, date)]);
  const todo = call.rooms.flatMap((r) => r.present.map((n) => ({ room: r.room, name: n }))).filter((p) => !done[`${p.room}|${p.name}`]);
  if (todo.length)
    await c.batch(
      todo.map((p) => ({
        sql: "INSERT INTO roll_marks (call_date, room_no, name, status, marked_at) VALUES (?, ?, ?, 'present', ?)",
        args: [date, p.room, p.name, now.toISOString()],
      })),
      "write",
    );
  return todo.length;
}
