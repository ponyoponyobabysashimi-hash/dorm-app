import { expect, test } from "vitest";
import { ago, localDateTime } from "./format";

const now = new Date("2026-12-16T12:00:00+09:00");
test("방금·분·시간·어제·날짜", () => {
  expect(ago("2026-12-16T02:59:40Z", now)).toBe("방금");
  expect(ago("2026-12-16T02:45:00Z", now)).toBe("15분 전");
  expect(ago("2026-12-16T00:00:00Z", now)).toBe("3시간 전");
  expect(ago("2026-12-15T05:00:00Z", now)).toBe("어제");
  expect(ago("2026-12-10T05:00:00Z", now)).toBe("12.10");
});
test("한국 시간 입력값 표시", () => {
  expect(localDateTime("2026-12-19T17:00")).toBe("12.19 (토) 17:00");
});
