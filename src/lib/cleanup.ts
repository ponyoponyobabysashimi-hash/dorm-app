import type { Client } from "@libsql/client";
import { addDays, opDay } from "./time";

/** 오래된 장부 지우기: 예약은 운영일 30일 넘게 지난 것, 외출·외박은 돌아온 날로부터 180일 넘은 것. 게시판·민원은 건드리지 않는다. */
export async function purge(c: Client, now: Date): Promise<{ reservations: number; outings: number }> {
  const r = await c.execute({ sql: "DELETE FROM reservations WHERE op_day < ?", args: [addDays(opDay(now), -30)] });
  const o = await c.execute({ sql: "DELETE FROM outings WHERE return_at < ?", args: [`${addDays(opDay(now), -180)}T00:00`] });
  await c.execute({ sql: "DELETE FROM roll_marks WHERE call_date < ?", args: [addDays(opDay(now), -180)] });
  return { reservations: r.rowsAffected, outings: o.rowsAffected };
}
