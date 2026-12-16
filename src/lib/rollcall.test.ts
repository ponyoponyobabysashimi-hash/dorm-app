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

import { claimOverdue, confirmReturn, overdueOutings } from "./outings";
import { markAllPresent, marksFor, setMark } from "./rollcall";
import { notifyOverdue } from "./overdue";
import { parseRoster, replaceRoster } from "./roster";

test("명단(CSV)에만 있는 학생도 점호 대상에 나오고, 외박 신청이 있으면 빠진다", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const p = parseRoster("호실,이름,학년\n224,김민준,1\n225,이서연,2\n225,박지후,2\n");
  if (!p.ok) throw new Error();
  await replaceRoster(c, p.rows);
  expect(await rollCall(c, "2026-12-16T23:00")).toMatchObject({ presentCount: 3 }); // 김민준은 둘 다에 있어도 한 명
  await out(c, a, "2026-12-16T17:00", "2026-12-17T20:00");
  const r = await rollCall(c, "2026-12-16T23:00");
  expect(r).toMatchObject({ presentCount: 2, awayCount: 1 });
  expect(r.rooms.find((x) => x.room === "225")?.present).toEqual(["박지후", "이서연"].sort());
});

test("CSV: 머리글·순서·큰따옴표·호/학년 글자 처리, 틀린 줄은 통째로 거부", () => {
  const bad = parseRoster("\uFEFF이름,호실\r\n김민준,224호\r\n\"이,서연\",225\r\n");
  expect(bad.ok).toBe(false);
  if (!bad.ok) expect(bad.errors[0]).toContain("3번째 줄");
  const ok = parseRoster("이름,호실,학년\r\n김민준,224호,1학년\r\n이서연,225,\r\n");
  expect(ok).toEqual({ ok: true, rows: [{ room: "224", name: "김민준", grade: 1 }, { room: "225", name: "이서연", grade: null }] });
  expect(parseRoster("224,김민준\n224,김민준").ok).toBe(false); // 중복
  expect(parseRoster("999,김민준").ok).toBe(false); // 호실
  expect(parseRoster("224,김민준,5").ok).toBe(false); // 학년
  expect(parseRoster("   \n").ok).toBe(false);
  expect(parseRoster("224\t김민준\t3")).toEqual({ ok: true, rows: [{ room: "224", name: "김민준", grade: 3 }] }); // 탭
});

test("명단 교체는 이전 명단을 지운다", async () => {
  const c = await testDb();
  await replaceRoster(c, [{ room: "224", name: "김민준", grade: 1 }]);
  await replaceRoster(c, [{ room: "225", name: "이서연", grade: null }]);
  expect((await rollCall(c, "2026-12-16T23:00")).rooms.map((r) => r.room)).toEqual(["225"]);
});

test("출석 체크 저장: 날짜별, 바꿀 수 있고, 지울 수 있고, 모르는 학생은 거부", async () => {
  const c = await testDb();
  await testStudent(c, "224", "김민준");
  await testStudent(c, "225", "이서연");
  expect(await setMark(c, "2026-12-16", "224", "김민준", "present", now)).toBe(true);
  expect(await setMark(c, "2026-12-16", "224", "김민준", "absent", now)).toBe(true);
  expect(await setMark(c, "2026-12-16", "999", "없는애", "present", now)).toBe(false);
  expect(await setMark(c, "2026-12-16", "224", "김민준", "late" as never, now)).toBe(false);
  expect(await marksFor(c, "2026-12-16")).toEqual({ "224|김민준": "absent" });
  expect(await marksFor(c, "2026-12-17")).toEqual({});
  expect(await setMark(c, "2026-12-16", "224", "김민준", null, now)).toBe(true);
  expect(await marksFor(c, "2026-12-16")).toEqual({});
});

test("전원 출석은 체크 안 한 점호 대상만, 결석 체크와 외박자는 그대로", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  await testStudent(c, "225", "이서연");
  await testStudent(c, "226", "박지후");
  await out(c, a, "2026-12-16T17:00", "2026-12-17T20:00");
  await setMark(c, "2026-12-16", "225", "이서연", "absent", now);
  expect(await markAllPresent(c, "2026-12-16T23:00", now)).toBe(1);
  expect(await marksFor(c, "2026-12-16")).toEqual({ "225|이서연": "absent", "226|박지후": "present" });
});

test("미복귀: 돌아올 시간이 지났고 확인 안 된 것만, 복귀 확인하면 빠진다", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  const x = await out(c, a, "2026-12-16T12:00", "2026-12-16T20:00", "외출");
  await out(c, b, "2026-12-16T12:00", "2026-12-16T23:00", "외출");
  if (!x.ok) throw new Error();
  expect((await overdueOutings(c, "2026-12-16T21:00")).map((o) => o.name)).toEqual(["김민준"]);
  expect(await confirmReturn(c, x.id, now)).toBe(true);
  expect(await confirmReturn(c, x.id, now)).toBe(false);
  expect(await overdueOutings(c, "2026-12-16T21:00")).toEqual([]);
  expect((await overdueOutings(c, "2026-12-17T00:00")).map((o) => o.name)).toEqual(["이서연"]);
});

test("미복귀 알림은 기다리는 시간이 지난 뒤 한 번만, 거절·복귀한 신청은 제외", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  const d = await testStudent(c, "226", "박지후");
  await out(c, a, "2026-12-16T12:00", "2026-12-16T20:00", "외출");
  const y = await out(c, b, "2026-12-16T12:00", "2026-12-16T20:00", "외출");
  const z = await out(c, d, "2026-12-16T12:00", "2026-12-16T20:00", "외출");
  if (!y.ok || !z.ok) throw new Error();
  await confirmReturn(c, y.id, now);
  await rejectOuting(c, z.id, "안 돼");
  expect(await claimOverdue(c, new Date("2026-12-16T20:05:00+09:00"), 10)).toEqual([]); // 아직 10분 안 지남
  expect((await claimOverdue(c, new Date("2026-12-16T20:10:00+09:00"), 10)).map((o) => o.name)).toEqual(["김민준"]);
  expect(await claimOverdue(c, new Date("2026-12-16T21:00:00+09:00"), 10)).toEqual([]); // 두 번째는 없음
  expect((await overdueOutings(c, "2026-12-16T21:00")).map((o) => o.name)).toEqual(["김민준"]); // 화면에는 계속 뜸
  expect(await notifyOverdue(c, new Date("2026-12-16T21:00:00+09:00"))).toBe(0);
});
