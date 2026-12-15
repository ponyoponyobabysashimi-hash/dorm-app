import { expect, test } from "vitest";
import type { Client } from "@libsql/client";
import { testDb } from "./testdb";
import { enterCode } from "./access";
import { bindIdentity } from "./identity";
import { setSetting } from "./settings";
import { ROOMS } from "./rooms";
import { cancelReservation, myReservations, rejectReservation, reserve, roomBoard, slotMinutes } from "./reservations";

const kst = (s: string) => new Date(`${s}+09:00`);
const morning = kst("2026-12-16T07:00");
let n = 0;
async function student(c: Client, bind = true): Promise<string> {
  const r = await enterCode(c, "000000", `k${n++}`, morning);
  if (!r.ok) throw new Error();
  if (bind) expect(await bindIdentity(c, r.deviceId, "224", `학생${String.fromCharCode(44032 + n)}`)).toBe("ok");
  return r.deviceId;
}
const base = { room: "info" as const, seat: "PC1", slotId: "s1", now: morning };

test("자리 수: 정보검색실 36, 세미나실 15, 체단실 없음", () => {
  expect(ROOMS.info.seats).toHaveLength(36);
  expect(ROOMS.seminar.seats).toHaveLength(15);
  expect(ROOMS.gym.seats).toBeNull();
});

test("06:50 전엔 closed", async () => {
  const c = await testDb();
  const a = await student(c);
  expect(await reserve(c, { ...base, deviceId: a, now: kst("2026-12-16T06:40") })).toEqual({ ok: false, reason: "closed" });
});

test("묶인 이름 없으면 no_identity", async () => {
  const c = await testDb();
  const a = await student(c, false);
  expect(await reserve(c, { ...base, deviceId: a })).toEqual({ ok: false, reason: "no_identity" });
});

test("동시에 같은 자리 → 하나만 ok", async () => {
  const c = await testDb();
  const [a, b] = [await student(c), await student(c)];
  const [x, y] = await Promise.all([reserve(c, { ...base, deviceId: a }), reserve(c, { ...base, deviceId: b })]);
  expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);
  expect(x.ok ? y : x).toEqual({ ok: false, reason: "taken" });
});

test("시간 겹치면 방이 달라도 overlap", async () => {
  const c = await testDb();
  await setSetting(c, "slots", {
    info: [{ id: "s1", start: "09:00", end: "10:00" }],
    seminar: [{ id: "x", start: "09:30", end: "10:30" }],
    gym: [],
  });
  const a = await student(c);
  expect((await reserve(c, { ...base, deviceId: a })).ok).toBe(true);
  expect(await reserve(c, { deviceId: a, room: "seminar", seat: "3", slotId: "x", now: morning })).toEqual({ ok: false, reason: "overlap" });
});

test("겹치지 않는 시간대 두 개는 됨", async () => {
  const c = await testDb();
  const a = await student(c);
  expect((await reserve(c, { ...base, deviceId: a })).ok).toBe(true);
  expect((await reserve(c, { ...base, deviceId: a, seat: "PC2", slotId: "s2" })).ok).toBe(true);
});

test("자정 넘는 시간대: 01:30에 예약 가능, 운영일은 전날", async () => {
  const c = await testDb();
  await setSetting(c, "slots", { info: [{ id: "late", start: "00:00", end: "02:00" }], seminar: [], gym: [] });
  expect(slotMinutes({ start: "00:00", end: "02:00" })).toEqual([1440, 1560]);
  expect(slotMinutes({ start: "23:00", end: "01:00" })).toEqual([1380, 1500]);
  expect(slotMinutes({ start: "09:00", end: "10:00" })).toEqual([540, 600]);
  const a = await student(c);
  const r = await reserve(c, { ...base, deviceId: a, slotId: "late", now: kst("2026-12-17T01:30") });
  expect(r.ok).toBe(true);
  expect(await myReservations(c, a, "2026-12-16")).toHaveLength(1);
});

test("이미 끝난 시간대는 closed", async () => {
  const c = await testDb();
  const a = await student(c);
  expect(await reserve(c, { ...base, deviceId: a, now: kst("2026-12-16T10:05") })).toEqual({ ok: false, reason: "closed" });
});

test("남의 예약 취소 불가, 내 예약은 취소", async () => {
  const c = await testDb();
  const [a, b] = [await student(c), await student(c)];
  const r = await reserve(c, { ...base, deviceId: a });
  if (!r.ok) throw new Error();
  expect(await cancelReservation(c, b, r.id)).toBe(false);
  expect(await cancelReservation(c, a, r.id)).toBe(true);
  expect((await reserve(c, { ...base, deviceId: b })).ok).toBe(true);
});

test("거절하면 자리 다시 빔, 사유 필수", async () => {
  const c = await testDb();
  const [a, b] = [await student(c), await student(c)];
  const r = await reserve(c, { ...base, deviceId: a });
  if (!r.ok) throw new Error();
  expect(await rejectReservation(c, r.id, "  ")).toBeNull();
  expect(await rejectReservation(c, r.id, "과도한 예약")).toEqual({ deviceId: a });
  const mine = await myReservations(c, a, "2026-12-16");
  expect(mine[0]).toMatchObject({ status: "rejected", rejectReason: "과도한 예약" });
  expect((await reserve(c, { ...base, deviceId: b })).ok).toBe(true);
});

test("체단실 정원 차면 full, 0이면 제한 없음", async () => {
  const c = await testDb();
  const gym = { room: "gym" as const, seat: null, slotId: "s1", now: morning };
  await setSetting(c, "gym_capacity", 2);
  const s = [await student(c), await student(c), await student(c)];
  expect((await reserve(c, { ...gym, deviceId: s[0] })).ok).toBe(true);
  expect((await reserve(c, { ...gym, deviceId: s[1] })).ok).toBe(true);
  expect(await reserve(c, { ...gym, deviceId: s[2] })).toEqual({ ok: false, reason: "full" });
  await setSetting(c, "gym_capacity", 0);
  expect((await reserve(c, { ...gym, deviceId: s[2] })).ok).toBe(true);
});

test("없는 자리·없는 시간대", async () => {
  const c = await testDb();
  const a = await student(c);
  expect(await reserve(c, { ...base, deviceId: a, seat: "PC99" })).toEqual({ ok: false, reason: "bad_seat" });
  expect(await reserve(c, { ...base, deviceId: a, room: "gym", seat: "PC1" })).toEqual({ ok: false, reason: "bad_seat" });
  expect(await reserve(c, { ...base, deviceId: a, slotId: "zz" })).toEqual({ ok: false, reason: "bad_slot" });
});

test("현황판에 내 자리 표시", async () => {
  const c = await testDb();
  const [a, b] = [await student(c), await student(c)];
  await reserve(c, { ...base, deviceId: a });
  const board = await roomBoard(c, "info", "2026-12-16", b);
  expect(board).toHaveLength(1);
  expect(board[0]).toMatchObject({ slotId: "s1", seat: "PC1", roomNo: "224", mine: false });
});
