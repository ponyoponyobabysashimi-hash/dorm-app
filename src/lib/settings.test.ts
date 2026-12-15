import { expect, test } from "vitest";
import { testDb } from "./testdb";
import { getSetting, setSetting } from "./settings";

test("기본값", async () => {
  const c = await testDb();
  expect(await getSetting(c, "report_threshold")).toBe(5);
  expect(await getSetting(c, "code_version")).toBe(1);
  expect(await getSetting(c, "gym_capacity")).toBe(0);
  const slots = await getSetting(c, "slots");
  expect(slots.info).toEqual([
    { id: "s1", start: "09:00", end: "10:00" },
    { id: "s2", start: "10:00", end: "11:30" },
    { id: "s3", start: "12:00", end: "13:00" },
  ]);
  expect(slots.seminar).toHaveLength(3);
  expect(slots.gym).toHaveLength(3);
});

test("저장한 값을 읽음", async () => {
  const c = await testDb();
  await setSetting(c, "report_threshold", 7);
  expect(await getSetting(c, "report_threshold")).toBe(7);
});
