import { expect, test } from "vitest";
import { testDb } from "./testdb";
import { setSetting } from "./settings";
import { changeEntryCode, deviceValid, enterCode, adminFailed, adminLocked } from "./access";

const now = new Date("2026-12-16T00:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

test("맞는 코드면 기기 발급", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  const r = await enterCode(c, "123456", "k", now);
  expect(r.ok).toBe(true);
  if (r.ok) expect(await deviceValid(c, r.deviceId)).toBe(true);
});

test("틀린 코드는 wrong", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  expect(await enterCode(c, "000000", "k", now)).toEqual({ ok: false, reason: "wrong" });
});

test("10분 안에 5번 틀리면 같은 키는 잠김, 다른 키는 안 잠김", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  for (let i = 0; i < 5; i++) await enterCode(c, "999999", "k", later(i * 1000));
  expect(await enterCode(c, "123456", "k", later(6000))).toEqual({ ok: false, reason: "locked" });
  expect((await enterCode(c, "123456", "k2", later(6000))).ok).toBe(true);
});

test("10분 지나면 풀림", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  for (let i = 0; i < 5; i++) await enterCode(c, "999999", "k", now);
  expect((await enterCode(c, "123456", "k", later(10 * 60_000 + 1000))).ok).toBe(true);
});

test("코드 바꾸면 예전 기기 무효", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  const r = await enterCode(c, "123456", "k", now);
  await changeEntryCode(c, "654321");
  if (r.ok) expect(await deviceValid(c, r.deviceId)).toBe(false);
  expect((await enterCode(c, "654321", "k", now)).ok).toBe(true);
});

test("없는 기기는 무효", async () => {
  const c = await testDb();
  expect(await deviceValid(c, "nope")).toBe(false);
});

test("코드 바뀐 뒤 다시 들어오면 같은 기기 ID 유지(이름 묶음 보존)", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  const r = await enterCode(c, "123456", "k", now);
  await changeEntryCode(c, "654321");
  if (!r.ok) throw new Error();
  const again = await enterCode(c, "654321", "k", now, r.deviceId);
  expect(again).toEqual({ ok: true, deviceId: r.deviceId });
  expect(await deviceValid(c, r.deviceId)).toBe(true);
});

test("쿠키를 버려도 같은 IP에서 30번 틀리면 IP 전체가 잠김", async () => {
  const c = await testDb();
  await setSetting(c, "entry_code", "123456");
  for (let i = 0; i < 30; i++) await enterCode(c, "999999", `pre${i}|1.2.3.4`, now, undefined, "1.2.3.4");
  expect(await enterCode(c, "123456", "new|1.2.3.4", now, undefined, "1.2.3.4")).toEqual({ ok: false, reason: "locked" });
  expect((await enterCode(c, "123456", "new|5.6.7.8", now, undefined, "5.6.7.8")).ok).toBe(true);
});

test("사감 비밀번호: 같은 IP에서 10번 틀리면 10분 잠김", async () => {
  const c = await testDb();
  const t0 = new Date("2026-12-15T12:00:00Z");
  for (let i = 0; i < 9; i++) await adminFailed(c, "1.2.3.4", t0);
  expect(await adminLocked(c, "1.2.3.4", t0)).toBe(false);
  await adminFailed(c, "1.2.3.4", t0);
  expect(await adminLocked(c, "1.2.3.4", t0)).toBe(true);
  expect(await adminLocked(c, "5.6.7.8", t0)).toBe(false);
  expect(await adminLocked(c, "1.2.3.4", new Date(t0.getTime() + 11 * 60_000))).toBe(false);
});
