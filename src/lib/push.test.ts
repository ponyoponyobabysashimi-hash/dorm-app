import { beforeEach, expect, test } from "vitest";
import { testDb } from "./testdb";
import { saveSub, sendTo, sendToAdmin, sendToAllStudents, type Sender } from "./push";

beforeEach(() => {
  process.env.VAPID_PUBLIC_KEY = "pub";
  process.env.VAPID_PRIVATE_KEY = "priv";
});
const sub = (e: string) => ({ endpoint: e, keys: { p256dh: "p", auth: "a" } });
const p = { title: "t", body: "b" };

test("한 기기의 구독 2개에 모두 보냄", async () => {
  const c = await testDb();
  await saveSub(c, "devA", sub("e1"));
  await saveSub(c, "devA", sub("e2"));
  const sent: string[] = [];
  const send: Sender = async (s) => { sent.push(s.endpoint); };
  expect(await sendTo(c, "devA", p, send)).toBe(2);
  expect(sent.sort()).toEqual(["e1", "e2"]);
});

test("410이면 구독 삭제, 막 만든 구독의 404는 유지", async () => {
  const c = await testDb();
  await saveSub(c, "devA", sub("gone"));
  await saveSub(c, "devA", sub("new404"));
  const send: Sender = async (s) => {
    throw Object.assign(new Error("x"), { statusCode: s.endpoint === "gone" ? 410 : 404 });
  };
  expect(await sendTo(c, "devA", p, send)).toBe(0);
  const left = await c.execute("SELECT endpoint FROM push_subs");
  expect(left.rows.map((r) => r.endpoint)).toEqual(["new404"]);
});

test("전체 학생 알림은 사감 구독 제외, 사감 알림은 사감만", async () => {
  const c = await testDb();
  await saveSub(c, "devA", sub("a"));
  await saveSub(c, "devB", sub("b"));
  await saveSub(c, "admin", sub("t"));
  const sent: string[] = [];
  const send: Sender = async (s) => { sent.push(s.endpoint); };
  expect(await sendToAllStudents(c, p, send)).toBe(2);
  expect(sent.sort()).toEqual(["a", "b"]);
  sent.length = 0;
  expect(await sendToAdmin(c, p, send)).toBe(1);
  expect(sent).toEqual(["t"]);
});

test("같은 구독을 다른 기기가 다시 저장하면 주인이 바뀜", async () => {
  const c = await testDb();
  await saveSub(c, "devA", sub("e"));
  await saveSub(c, "devB", sub("e"));
  const sent: string[] = [];
  expect(await sendTo(c, "devA", p, async (s) => { sent.push(s.endpoint); })).toBe(0);
  expect(await sendTo(c, "devB", p, async (s) => { sent.push(s.endpoint); })).toBe(1);
});

test("VAPID 키 없으면 0", async () => {
  const c = await testDb();
  delete process.env.VAPID_PUBLIC_KEY;
  await saveSub(c, "devA", sub("e"));
  expect(await sendTo(c, "devA", p, async () => {})).toBe(0);
});
