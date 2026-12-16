import { expect, test } from "vitest";
import { testDb } from "./testdb";
import { getSetting, setSetting } from "./settings";
import { cleanSlots } from "./settings";

test("기본값", async () => {
  const c = await testDb();
  expect(await getSetting(c, "report_threshold")).toBe(5);
  expect(await getSetting(c, "code_version")).toBe(1);
  expect(await getSetting(c, "gym_capacity")).toBe(8);
  const slots = await getSetting(c, "slots");
  const evening = [
    { id: "s1", start: "21:00", end: "22:00" },
    { id: "s2", start: "22:00", end: "23:30" },
    { id: "s3", start: "00:00", end: "01:00" },
    { id: "s4", start: "01:00", end: "02:00" },
  ];
  expect(slots.info).toEqual(evening);
  expect(slots.seminar).toEqual(evening);
  expect(slots.gym).toEqual(evening);
});

test("저장한 값을 읽음", async () => {
  const c = await testDb();
  await setSetting(c, "report_threshold", 7);
  expect(await getSetting(c, "report_threshold")).toBe(7);
});

test("cleanSlots: 시각 꼴·순서를 확인하고 정렬, 빈 줄은 버린다", () => {
  expect(cleanSlots([
    { start: "12:00", end: "13:00" },
    { start: "", end: "" },
    { start: "09:00", end: "10:00" },
    { start: "00:00", end: "02:00" },
  ])?.map((s) => `${s.start}-${s.end}`)).toEqual(["09:00-10:00", "12:00-13:00", "00:00-02:00"]);
  expect(cleanSlots([{ start: "9:00", end: "10:00" }])).toBeNull();
  expect(cleanSlots([{ start: "10:00", end: "10:00" }])).toBeNull();
  expect(cleanSlots([{ start: "11:00", end: "10:00" }])).toBeNull();
  expect(cleanSlots([{ start: "23:00", end: "01:00" }])?.length).toBe(1);
  expect(cleanSlots([{ start: "01:00", end: "03:00" }])).toBeNull(); // 02:00 넘어감
  const ids = cleanSlots([{ start: "09:00", end: "10:00" }, { start: "10:00", end: "11:00" }])!.map((s) => s.id);
  expect(new Set(ids).size).toBe(2);
});
