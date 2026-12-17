import { expect, test } from "vitest";
import { testDb, testStudent } from "./testdb";
import { giveEntry, ledger, stageOf, summary, voidEntry } from "./points";

const now = new Date("2026-12-16T10:00:00+09:00");
const give = (c: Awaited<ReturnType<typeof testDb>>, kind: string, amount: number, reason = "사유", name = "김민준", roomNo = "224") =>
  giveEntry(c, { roomNo, name, kind, amount, reason, now });

test("상점·벌점은 합쳐서 현재 벌점이 되고 0 밑으로 안 내려간다", async () => {
  const c = await testDb();
  await testStudent(c, "224", "김민준");
  await give(c, "벌점", 4);
  await give(c, "벌점", 3);
  await give(c, "상점", 2);
  expect(await summary(c, "224", "김민준")).toMatchObject({ merit: 2, demerit: 7, current: 5, stage: "주의 대상" });
  await give(c, "상점", 20);
  expect(await summary(c, "224", "김민준")).toMatchObject({ current: 0, stage: null });
});

test("등록 안 된 학생·이상한 값은 거부", async () => {
  const c = await testDb();
  await testStudent(c, "224", "김민준");
  expect(await give(c, "벌점", 1, "x", "없는애")).toEqual({ ok: false, reason: "unknown_student" });
  expect(await give(c, "벌점", 0)).toEqual({ ok: false, reason: "invalid" });
  expect(await give(c, "벌점", 21)).toEqual({ ok: false, reason: "invalid" });
  expect(await give(c, "벌점", 1.5)).toEqual({ ok: false, reason: "invalid" });
  expect(await give(c, "벌점", 1, "  ")).toEqual({ ok: false, reason: "invalid" });
  expect(await give(c, "칭찬", 1)).toEqual({ ok: false, reason: "invalid" });
});

test("취소한 기록은 합계에서 빠지고 기록에는 남는다", async () => {
  const c = await testDb();
  await testStudent(c, "224", "김민준");
  const r = await give(c, "벌점", 6);
  if (!r.ok) throw new Error();
  expect(await voidEntry(c, r.id)).toBe(true);
  expect(await voidEntry(c, r.id)).toBe(false);
  const s = await summary(c, "224", "김민준");
  expect(s).toMatchObject({ demerit: 0, current: 0 });
  expect(s.entries).toHaveLength(1);
  expect(s.entries[0].voided).toBe(true);
});

test("주의·경고·명령퇴사는 점수 0으로 남고 조치 목록에 뜬다", async () => {
  const c = await testDb();
  const dev = await testStudent(c, "224", "김민준");
  const r = await give(c, "경고", 99, "무단 외박");
  expect(r).toMatchObject({ ok: true, deviceId: dev });
  const s = await summary(c, "224", "김민준");
  expect(s.actions.map((a) => [a.kind, a.amount])).toEqual([["경고", 0]]);
  expect(s.current).toBe(0);
});

test("학생은 남의 기록을 못 본다(호실·이름으로만 묶임) + 명부는 현재 벌점 높은 순", async () => {
  const c = await testDb();
  await testStudent(c, "224", "김민준");
  await testStudent(c, "225", "이서연");
  await testStudent(c, "226", "박지후");
  await give(c, "벌점", 10, "x", "이서연", "225");
  await give(c, "벌점", 5, "x", "김민준", "224");
  await give(c, "경고", 0, "x", "이서연", "225");
  expect((await summary(c, "224", "김민준")).demerit).toBe(5);
  const l = await ledger(c);
  expect(l.map((s) => s.name)).toEqual(["이서연", "김민준", "박지후"]);
  expect(l[0]).toMatchObject({ current: 10, stage: "경고 대상", lastAction: "경고" });
  expect((await ledger(c, "225")).map((s) => s.name)).toEqual(["이서연"]);
});

test("단계는 기준 점수 이상에서 가장 높은 것", () => {
  expect([0, 4, 5, 9, 10, 15, 30].map(stageOf)).toEqual([null, null, "주의 대상", "주의 대상", "경고 대상", "명령퇴사 검토", "명령퇴사 검토"]);
});

test("열람 요청: 요청 → 사감이 열어 주면 시간 안에만 열림, 거절·중복 처리", async () => {
  const { requestView, decideView, myLatestRequest, pendingRequests } = await import("./points");
  const c = await testDb();
  const dev = await testStudent(c, "224", "김민준");
  expect(await myLatestRequest(c, dev, now)).toBeNull();
  const r = await requestView(c, { deviceId: dev, roomNo: "224", name: "김민준", now });
  if (!r.ok) throw new Error();
  expect(await requestView(c, { deviceId: dev, roomNo: "224", name: "김민준", now })).toEqual({ ok: false, reason: "already_pending" });
  expect((await myLatestRequest(c, dev, now))?.open).toBe(false);
  expect(await pendingRequests(c)).toHaveLength(1);
  expect(await decideView(c, r.id, true, now)).toEqual({ deviceId: dev });
  expect(await decideView(c, r.id, false, now)).toBeNull(); // 이미 처리됨
  expect((await myLatestRequest(c, dev, new Date(now.getTime() + 10 * 60_000)))?.open).toBe(true);
  expect((await myLatestRequest(c, dev, new Date(now.getTime() + 31 * 60_000)))?.open).toBe(false);
  const r2 = await requestView(c, { deviceId: dev, roomNo: "224", name: "김민준", now });
  if (!r2.ok) throw new Error();
  await decideView(c, r2.id, false, now);
  expect((await myLatestRequest(c, dev, now))).toMatchObject({ status: "declined", open: false });
});
