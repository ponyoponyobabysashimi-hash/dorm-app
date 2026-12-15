import { expect, test } from "vitest";
import type { Client } from "@libsql/client";
import { testDb } from "./testdb";
import { enterCode } from "./access";
import { bindIdentity, findDevicesByName, getIdentity, unbindIdentity } from "./identity";

const now = new Date("2026-12-16T00:00:00Z");
async function device(c: Client): Promise<string> {
  const r = await enterCode(c, "000000", Math.random().toString(), now);
  if (!r.ok) throw new Error("enter failed");
  return r.deviceId;
}

test("묶으면 고정", async () => {
  const c = await testDb();
  const a = await device(c);
  expect(await bindIdentity(c, a, "224", "김민준")).toBe("ok");
  expect(await getIdentity(c, a)).toEqual({ room: "224", name: "김민준" });
  expect(await bindIdentity(c, a, "512", "다른이름")).toBe("already_bound");
  expect(await getIdentity(c, a)).toEqual({ room: "224", name: "김민준" });
});

test("호실이 다른 동명이인은 됨", async () => {
  const c = await testDb();
  const [a, b] = [await device(c), await device(c)];
  expect(await bindIdentity(c, a, "224", "김민준")).toBe("ok");
  expect(await bindIdentity(c, b, "512", "김민준")).toBe("ok");
});

test("같은 호실·이름은 다른 기기에서 taken", async () => {
  const c = await testDb();
  const [a, b] = [await device(c), await device(c)];
  await bindIdentity(c, a, "224", "김민준");
  expect(await bindIdentity(c, b, "224", "김민준")).toBe("taken");
  expect(await getIdentity(c, b)).toBeNull();
});

test("호실 형식과 이름 규칙", async () => {
  const c = await testDb();
  const a = await device(c);
  for (const room of ["724", "24", "abc", "1012"]) expect(await bindIdentity(c, a, room, "김민준")).toBe("invalid");
  expect(await bindIdentity(c, a, "101", "")).toBe("invalid");
  expect(await bindIdentity(c, a, "101", "이름이너무너무길어요열한")).toBe("invalid");
  expect(await bindIdentity(c, a, "101", "김<b>")).toBe("invalid");
  expect(await bindIdentity(c, a, "101", "  Kim 민준 ")).toBe("ok");
  expect(await getIdentity(c, a)).toEqual({ room: "101", name: "Kim 민준" });
});

test("풀면 다시 묶을 수 있음", async () => {
  const c = await testDb();
  const [a, b] = [await device(c), await device(c)];
  await bindIdentity(c, a, "224", "김민준");
  await unbindIdentity(c, a);
  expect(await getIdentity(c, a)).toBeNull();
  expect(await bindIdentity(c, b, "224", "김민준")).toBe("ok");
});

test("이름으로 찾기", async () => {
  const c = await testDb();
  const a = await device(c);
  await bindIdentity(c, a, "224", "김민준");
  expect(await findDevicesByName(c, "민준")).toEqual([{ deviceId: a, room: "224", name: "김민준" }]);
});
