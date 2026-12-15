import { expect, test } from "vitest";
import { createPost } from "./board";
import { purge } from "./cleanup";
import { testDb, testStudent } from "./testdb";

async function addRes(c: Awaited<ReturnType<typeof testDb>>, id: string, day: string) {
  await c.execute({
    sql: "INSERT INTO reservations (id, room, seat, op_day, slot_id, start_min, end_min, device_id, room_no, name, created_at) VALUES (?, 'seminar', ?, ?, 's1', 540, 600, 'd', '224', '가', ?)",
    args: [id, id, day, `${day}T00:00:00Z`],
  });
}

test("purge: 운영일 30일 넘은 예약, 돌아온 지 180일 넘은 외출을 지우고 게시글은 둔다", async () => {
  const c = await testDb();
  const now = new Date("2026-12-15T03:00:00Z"); // 한국 12:00, 운영일 12-15
  await addRes(c, "old", "2026-11-14"); // 31일 전
  await addRes(c, "keep", "2026-11-16"); // 29일 전
  for (const [id, back] of [["o-old", "2026-06-17T12:00"], ["o-keep", "2026-06-20T12:00"]]) { // 돌아온 날 기준 181일·178일 전
    await c.execute({
      sql: "INSERT INTO outings (id, device_id, room_no, name, kind, reason, leave_at, return_at, created_at) VALUES (?, 'd', '224', '가', '외출', 'x', '2026-06-17T10:00', ?, '2026-06-01T00:00:00Z')",
      args: [id, back],
    });
  }
  const dev = await testStudent(c, "224", "가나");
  await createPost(c, { deviceId: dev, body: "오래된 글", anonymous: true, photos: [], now: new Date("2025-01-01T00:00:00Z") });

  expect(await purge(c, now)).toEqual({ reservations: 1, outings: 1 });
  expect((await c.execute("SELECT id FROM reservations")).rows.map((r) => r.id)).toEqual(["keep"]);
  expect((await c.execute("SELECT id FROM outings")).rows.map((r) => r.id)).toEqual(["o-keep"]);
  expect((await c.execute("SELECT COUNT(*) AS n FROM posts")).rows[0].n).toBe(1);
});
