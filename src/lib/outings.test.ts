import { expect, test } from "vitest";
import { testDb, testStudent } from "./testdb";
import { adminOutings, cancelOuting, createOuting, myOutings, rejectOuting } from "./outings";

const now = new Date("2026-12-16T10:00:00+09:00");
const ok = { kind: "외박" as const, reason: "집에 감", leaveAt: "2026-12-16T17:00", returnAt: "2026-12-18T20:00", now };

test("정상 접수", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const r = await createOuting(c, { ...ok, deviceId: a });
  expect(r.ok).toBe(true);
  const [o] = await myOutings(c, a);
  expect(o).toMatchObject({ status: "accepted", kind: "외박", roomNo: "224", name: "김민준", createdAt: now.toISOString() });
});

test("복귀가 나감보다 앞이면 invalid, 사유 없어도 invalid, 이상한 구분 invalid", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  expect(await createOuting(c, { ...ok, deviceId: a, returnAt: "2026-12-16T16:00" })).toEqual({ ok: false, reason: "invalid" });
  expect(await createOuting(c, { ...ok, deviceId: a, reason: " " })).toEqual({ ok: false, reason: "invalid" });
  expect(await createOuting(c, { ...ok, deviceId: a, kind: "여행" as never })).toEqual({ ok: false, reason: "invalid" });
  expect(await createOuting(c, { ...ok, deviceId: a, leaveAt: "내일" })).toEqual({ ok: false, reason: "invalid" });
});

test("당일 신청만: 내일·어제 나가는 신청은 not_today, 한국 날짜 기준", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  expect(await createOuting(c, { ...ok, deviceId: a, leaveAt: "2026-12-17T09:00" })).toEqual({ ok: false, reason: "not_today" });
  expect(await createOuting(c, { ...ok, deviceId: a, leaveAt: "2026-12-15T23:00" })).toEqual({ ok: false, reason: "not_today" });
  // 한국 00:30 = UTC 전날 15:30. 한국 날짜로 오늘이면 받는다
  const late = new Date("2026-12-17T00:30:00+09:00");
  expect((await createOuting(c, { ...ok, deviceId: a, leaveAt: "2026-12-17T01:00", now: late })).ok).toBe(true);
});

test("이름 없으면 no_identity", async () => {
  const c = await testDb();
  const a = await testStudent(c);
  expect(await createOuting(c, { ...ok, deviceId: a })).toEqual({ ok: false, reason: "no_identity" });
});

test("남의 신청 취소 불가", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  const r = await createOuting(c, { ...ok, deviceId: a });
  if (!r.ok) throw new Error();
  expect(await cancelOuting(c, b, r.id)).toBe(false);
  expect(await cancelOuting(c, a, r.id)).toBe(true);
  expect(await myOutings(c, a)).toEqual([]);
});

test("사유 없는 거절은 null, 거절하면 기록", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const r = await createOuting(c, { ...ok, deviceId: a });
  if (!r.ok) throw new Error();
  expect(await rejectOuting(c, r.id, "")).toBeNull();
  expect(await rejectOuting(c, r.id, "이번 주 너무 많음")).toEqual({ deviceId: a });
  expect((await myOutings(c, a))[0]).toMatchObject({ status: "rejected", rejectReason: "이번 주 너무 많음" });
  expect(await cancelOuting(c, a, r.id)).toBe(false);
});

test("이번 주 횟수는 같은 호실·이름만, 지난주·취소 제외", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  for (let i = 0; i < 3; i++) await createOuting(c, { ...ok, deviceId: a });
  const x = await createOuting(c, { ...ok, deviceId: a });
  if (x.ok) await cancelOuting(c, a, x.id);
  await createOuting(c, { ...ok, deviceId: a, leaveAt: "2026-12-09T17:00", now: new Date("2026-12-09T10:00:00+09:00") }); // 지난주
  const b = await testStudent(c, "225", "이서연");
  await createOuting(c, { ...ok, deviceId: b });
  const list = await adminOutings(c, "2026-12-14", "2026-12-20", now);
  expect(list.filter((o) => o.name === "김민준").every((o) => o.weekCount === 3)).toBe(true);
  expect(list.find((o) => o.name === "이서연")?.weekCount).toBe(1);
  expect(list.some((o) => o.status === "cancelled")).toBe(false);
});
