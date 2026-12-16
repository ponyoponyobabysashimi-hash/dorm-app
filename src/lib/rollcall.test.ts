import { expect, test } from "vitest";
import { testDb, testStudent } from "./testdb";
import { cancelOuting, createOuting, rejectOuting } from "./outings";
import { rollCall } from "./rollcall";

const now = new Date("2026-12-16T10:00:00+09:00");
const out = (c: Awaited<ReturnType<typeof testDb>>, deviceId: string, leaveAt: string, returnAt: string, kind: "외출" | "외박" = "외박") =>
  createOuting(c, { deviceId, kind, reason: "사정", leaveAt, returnAt, now });

test("외박 중인 학생은 명렬표에서 빠지고, 돌아온 뒤에는 다시 들어온다", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  await testStudent(c, "224", "최도윤");
  await testStudent(c, "225", "이서연");
  await out(c, a, "2026-12-16T17:00", "2026-12-18T20:00");
  const night = await rollCall(c, "2026-12-16T23:00");
  expect(night.rooms.find((r) => r.room === "224")).toMatchObject({ present: ["최도윤"], away: [{ name: "김민준", kind: "외박" }] });
  expect(night).toMatchObject({ presentCount: 2, awayCount: 1 });
  expect((await rollCall(c, "2026-12-17T23:00")).awayCount).toBe(1);
  expect((await rollCall(c, "2026-12-18T20:00")).awayCount).toBe(0); // 돌아오는 시각 정각부터 점호 대상
  expect((await rollCall(c, "2026-12-16T16:59")).awayCount).toBe(0); // 아직 안 나감
});

test("거절·취소된 신청은 빼지 않는다", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  const x = await out(c, a, "2026-12-16T17:00", "2026-12-17T20:00");
  const y = await out(c, b, "2026-12-16T17:00", "2026-12-17T20:00");
  if (!x.ok || !y.ok) throw new Error();
  await rejectOuting(c, x.id, "안 돼");
  await cancelOuting(c, b, y.id);
  const r = await rollCall(c, "2026-12-16T23:00");
  expect(r).toMatchObject({ presentCount: 2, awayCount: 0 });
});

test("외출은 짧은 시간만, 같은 학생의 신청이 겹쳐도 한 번만 센다, 이름 미등록은 명단에 없다", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  await testStudent(c);
  await out(c, a, "2026-12-16T18:00", "2026-12-16T21:00", "외출");
  await out(c, a, "2026-12-16T19:00", "2026-12-16T22:00", "외출");
  expect(await rollCall(c, "2026-12-16T20:00")).toMatchObject({ presentCount: 0, awayCount: 1 });
  expect(await rollCall(c, "2026-12-16T22:00")).toMatchObject({ presentCount: 1, awayCount: 0 });
});
