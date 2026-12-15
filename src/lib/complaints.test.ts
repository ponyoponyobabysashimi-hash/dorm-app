import { expect, test } from "vitest";
import { testDb, testStudent } from "./testdb";
import { adminReply, adminThread, adminThreads, myThread, sendComplaint } from "./complaints";

test("이름 없으면 no_identity, 빈 글은 invalid", async () => {
  const c = await testDb();
  const nobody = await testStudent(c);
  const a = await testStudent(c, "224", "김민준");
  expect(await sendComplaint(c, { deviceId: nobody, body: "x", photos: [] })).toEqual({ ok: false, reason: "no_identity" });
  expect(await sendComplaint(c, { deviceId: a, body: " ", photos: [] })).toEqual({ ok: false, reason: "invalid" });
  expect(await sendComplaint(c, { deviceId: a, body: "x", photos: ["1", "2", "3", "4", "5"] })).toEqual({ ok: false, reason: "invalid" });
});

test("내 대화만 보이고 답장은 사감 표시", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  await sendComplaint(c, { deviceId: a, body: "룸메 문제", photos: [] });
  await sendComplaint(c, { deviceId: b, body: "다른 민원", photos: [] });
  await adminReply(c, a, "내일 이야기해요");
  const mine = await myThread(c, a);
  expect(mine.map((m) => [m.fromAdmin, m.body])).toEqual([[false, "룸메 문제"], [true, "내일 이야기해요"]]);
  expect(JSON.stringify(mine)).not.toContain("다른 민원");
});

test("사감 목록: 기기별 최신순, 안 읽음 수, 열면 0", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  await sendComplaint(c, { deviceId: a, body: "1", photos: [], now: new Date("2026-12-16T01:00:00Z") });
  await sendComplaint(c, { deviceId: a, body: "2", photos: [], now: new Date("2026-12-16T01:01:00Z") });
  await sendComplaint(c, { deviceId: b, body: "3", photos: [], now: new Date("2026-12-16T02:00:00Z") });
  const list = await adminThreads(c);
  expect(list.map((t) => [t.name, t.unread, t.lastBody])).toEqual([["이서연", 1, "3"], ["김민준", 2, "2"]]);
  await adminThread(c, a);
  expect((await adminThreads(c)).find((t) => t.deviceId === a)?.unread).toBe(0);
});
