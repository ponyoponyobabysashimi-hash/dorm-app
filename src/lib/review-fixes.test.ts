// Codex 독립 검수(2026-12-15)에서 나온 문제를 재현하는 시험
import { expect, test } from "vitest";
import { enterCode } from "./access";
import {
  addComment, answerPost, createNotice, createPost, deleteItem, flagged, getNotice, listComments, photoAllowed, report, setHidden, toggleLike,
} from "./board";
import { sendComplaint } from "./complaints";
import { purge } from "./cleanup";
import { createOuting } from "./outings";
import { reserve, roomBoard } from "./reservations";
import { cleanSlots, setSetting } from "./settings";
import { testDb, testStudent } from "./testdb";

const at = (s: string) => new Date(`${s}+09:00`);
const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";

test("시간대 id가 바뀌어도 같은 시간 같은 자리는 한 명만", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "가");
  const b = await testStudent(c, "225", "나");
  await setSetting(c, "slots", { info: [], seminar: [{ id: "s1", start: "09:00", end: "10:00" }], gym: [] });
  expect((await reserve(c, { deviceId: a, room: "seminar", seat: "1", slotId: "s1", now: at("2026-12-15T08:00") })).ok).toBe(true);
  await setSetting(c, "slots", { info: [], seminar: cleanSlots([{ start: "09:00", end: "10:00" }])!, gym: [] });
  const r = await reserve(c, { deviceId: b, room: "seminar", seat: "1", slotId: "t540-600", now: at("2026-12-15T08:00") });
  expect(r).toEqual({ ok: false, reason: "taken" });
});

test("체단실 정원은 시간이 겹치는 예약을 모두 센다", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "가");
  const b = await testStudent(c, "225", "나");
  await setSetting(c, "gym_capacity", 1);
  await setSetting(c, "slots", { info: [], seminar: [], gym: [{ id: "s1", start: "09:00", end: "10:00" }] });
  expect((await reserve(c, { deviceId: a, room: "gym", seat: null, slotId: "s1", now: at("2026-12-15T08:00") })).ok).toBe(true);
  await setSetting(c, "slots", { info: [], seminar: [], gym: cleanSlots([{ start: "09:00", end: "10:00" }])! });
  expect(await reserve(c, { deviceId: b, room: "gym", seat: null, slotId: "t540-600", now: at("2026-12-15T08:00") })).toEqual({ ok: false, reason: "full" });
});

test("roomBoard는 시작·끝 분을 함께 준다(시간대가 바뀌어도 화면에 남게)", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "가");
  await setSetting(c, "slots", { info: [], seminar: [{ id: "s1", start: "09:00", end: "10:00" }], gym: [] });
  await reserve(c, { deviceId: a, room: "seminar", seat: "1", slotId: "s1", now: at("2026-12-15T08:00") });
  const [x] = await roomBoard(c, "seminar", "2026-12-15");
  expect([x.startMin, x.endMin]).toEqual([540, 600]);
});

test("한 방 안에서 겹치는 시간대는 저장 거부", () => {
  expect(cleanSlots([{ start: "09:00", end: "10:00" }, { start: "09:30", end: "10:30" }])).toBeNull();
  expect(cleanSlots([{ start: "09:00", end: "10:00" }, { start: "10:00", end: "11:00" }])?.length).toBe(2);
});

test("입장 코드를 정하지 않았으면 어떤 코드로도 못 들어온다", async () => {
  const c = await testDb();
  const env = process.env.ENTRY_CODE;
  delete process.env.ENTRY_CODE;
  try {
    await c.execute("DELETE FROM settings WHERE key = 'entry_code'");
    expect((await enterCode(c, "000000", "k", new Date())).ok).toBe(false);
    expect((await enterCode(c, "", "k2", new Date())).ok).toBe(false);
  } finally {
    if (env !== undefined) process.env.ENTRY_CODE = env;
  }
});

test("사진은 볼 수 있는 글의 것만: 공지·보이는 글은 누구나, 가린 글·민원은 주인과 사감만", async () => {
  const c = await testDb();
  const me = await testStudent(c, "224", "가");
  const other = await testStudent(c, "225", "나");
  await createNotice(c, { title: "t", body: "b", photos: [P1], pinned: false });
  const post = await createPost(c, { deviceId: me, body: "글", anonymous: true, photos: [P2] });
  expect(await photoAllowed(c, P1, other)).toBe(true);
  expect(await photoAllowed(c, P2, other)).toBe(true);
  await setHidden(c, "post", post.ok ? post.id : "", true);
  expect(await photoAllowed(c, P2, other)).toBe(false);
  expect(await photoAllowed(c, P2, me)).toBe(true);
  expect(await photoAllowed(c, P2, "admin")).toBe(true);
  const P3 = "33333333-3333-4333-8333-333333333333";
  await sendComplaint(c, { deviceId: me, body: "민원", photos: [P3] });
  expect(await photoAllowed(c, P3, other)).toBe(false);
  expect(await photoAllowed(c, P3, me)).toBe(true);
  expect(await photoAllowed(c, "44444444-4444-4444-8444-444444444444", me)).toBe(false);
});

test("글을 지우면 딸린 사진 id를 돌려준다(파일 지우기용)", async () => {
  const c = await testDb();
  const me = await testStudent(c, "224", "가");
  const post = await createPost(c, { deviceId: me, body: "글", anonymous: true, photos: [P1, P2] });
  expect(await deleteItem(c, "post", post.ok ? post.id : "")).toEqual([P1, P2]);
});

test("가린 글에는 댓글·좋아요·신고 안 됨, 공식 답변은 신고 안 됨", async () => {
  const c = await testDb();
  const me = await testStudent(c, "224", "가");
  const p = await createPost(c, { deviceId: me, body: "글", anonymous: true, photos: [] });
  const id = p.ok ? p.id : "";
  await answerPost(c, id, "답변");
  const official = (await listComments(c, "post", id, me)).find((m) => m.official)!;
  await setSetting(c, "report_threshold", 1);
  expect(await report(c, me, "comment", official.id)).toEqual({ hidden: false });
  await setHidden(c, "post", id, true);
  expect((await addComment(c, { deviceId: me, parentType: "post", parentId: id, body: "댓글", anonymous: true })).ok).toBe(false);
  await expect(toggleLike(c, me, "post", id)).rejects.toThrow();
  expect(await report(c, me, "post", id)).toEqual({ hidden: false });
  expect((await c.execute("SELECT COUNT(*) AS n FROM reports WHERE target_type = 'post'")).rows[0].n).toBe(0);
});

test("flagged는 검사 안 된 글을 빼고, 공지 댓글은 parentType을 알려 준다", async () => {
  const c = await testDb();
  const me = await testStudent(c, "224", "가");
  const n = await createNotice(c, { title: "t", body: "b", photos: [], pinned: false });
  const m = await addComment(c, { deviceId: me, parentType: "notice", parentId: n, body: "댓글", anonymous: true });
  await c.execute("UPDATE comments SET mod = 'suspect'");
  await createPost(c, { deviceId: me, body: "검사 안 됨", anonymous: true, photos: [] });
  await c.execute("UPDATE posts SET mod = 'unchecked'");
  const f = await flagged(c);
  expect(f.map((x) => [x.id, x.parentType])).toEqual([[m.ok ? m.id : "", "notice"]]);
});

test("getNotice: 목록 100개 제한과 상관없이 한 개를 찾는다", async () => {
  const c = await testDb();
  const id = await createNotice(c, { title: "t", body: "b", photos: [], pinned: false });
  expect((await getNotice(c, id, "x"))?.title).toBe("t");
  expect(await getNotice(c, "없음", "x")).toBeNull();
});

test("외출: 달력에 없는 날짜는 거부", async () => {
  const c = await testDb();
  const me = await testStudent(c, "224", "가");
  const r = await createOuting(c, { deviceId: me, kind: "외출", reason: "x", leaveAt: "2026-02-30T10:00", returnAt: "2026-02-30T12:00", now: new Date() });
  expect(r).toEqual({ ok: false, reason: "invalid" });
});

test("purge: 외출은 돌아오는 날 기준 180일, 먼 미래 외박은 안 지운다", async () => {
  const c = await testDb();
  await c.execute({
    sql: "INSERT INTO outings (id, device_id, room_no, name, kind, reason, leave_at, return_at, created_at) VALUES ('future', 'd', '224', '가', '외박', 'x', '2026-12-20T10:00', '2026-12-21T10:00', '2026-01-01T00:00:00Z')",
    args: [],
  });
  expect((await purge(c, new Date("2026-12-15T03:00:00Z"))).outings).toBe(0);
});
