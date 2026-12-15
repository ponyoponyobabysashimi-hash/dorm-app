import { expect, test } from "vitest";
import { bookingOpen, kstLocal, kstParts, opDay, weekStart } from "./time";

const kst = (s: string) => new Date(`${s}+09:00`);

test("06:49는 닫힘, 전날 운영일", () => {
  expect(bookingOpen(kst("2026-12-16T06:49"))).toBe(false);
  expect(opDay(kst("2026-12-16T06:49"))).toBe("2026-12-15");
});
test("06:50 열림", () => {
  expect(bookingOpen(kst("2026-12-16T06:50"))).toBe(true);
  expect(opDay(kst("2026-12-16T06:50"))).toBe("2026-12-16");
});
test("새벽 01:59는 전날 운영일로 열림", () => {
  expect(bookingOpen(kst("2026-12-17T01:59"))).toBe(true);
  expect(opDay(kst("2026-12-17T01:59"))).toBe("2026-12-16");
});
test("02:00 닫힘", () => expect(bookingOpen(kst("2026-12-17T02:00"))).toBe(false));
test("주 시작은 월요일", () => expect(weekStart(kst("2026-12-20T23:00"))).toBe("2026-12-14"));
test("UTC 자정 근처도 한국 날짜로", () => expect(kstParts(new Date("2026-12-15T16:30:00Z"))).toEqual({ ymd: "2026-12-16", minutes: 90 }));

test("kstLocal: UTC를 한국 시간 datetime-local 꼴로", () => {
  expect(kstLocal(new Date("2026-12-15T15:05:00Z"))).toBe("2026-12-16T00:05");
});
